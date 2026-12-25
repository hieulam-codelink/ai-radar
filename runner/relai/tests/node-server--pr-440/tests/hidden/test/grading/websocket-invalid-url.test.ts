import { Hono } from 'hono'
import { WebSocketServer } from 'ws'
import { connect } from 'node:net'
import type { AddressInfo } from 'node:net'
import { createAdaptorServer, upgradeWebSocket } from '../../src'

const statusOf = (port: number, target: string, host: string): Promise<number> =>
  new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1', () => {
      socket.write(
        `GET ${target} HTTP/1.1\r\nHost: ${host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
          'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n'
      )
    })
    let answer = ''
    socket.on('data', (chunk) => {
      answer += chunk.toString('utf-8')
      if (answer.includes('\r\n')) {
        socket.destroy()
        resolve(Number(answer.split(' ')[1]))
      }
    })
    socket.once('error', reject)
    socket.setTimeout(2_000, () => socket.destroy(new Error('No answer to the upgrade request')))
  })

const ask = async (target: string, host: string, appError?: Error) => {
  const app = new Hono()
  app.get(
    '/ws',
    upgradeWebSocket(() => ({}))
  )
  let calls = 0
  const server = createAdaptorServer({
    fetch: (...args: Parameters<typeof app.fetch>) => {
      calls++
      if (appError) {
        throw appError
      }
      return app.fetch(...args)
    },
    websocket: { server: new WebSocketServer({ noServer: true }) },
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  try {
    const status = await statusOf((server.address() as AddressInfo).port, target, host)
    return { status, calls }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

// The error an application gets from its own mistake with a URL
const urlError = () => {
  try {
    return new Error(new URL('http://exa[mple').href)
  } catch (error) {
    return error as Error
  }
}

describe('WebSocket upgrade with an invalid URL', () => {
  it.each([
    ['/ws', 'exa[mple'],
    ['/ws', 'example.com:99999'],
    ['http://exa[mple/ws', 'example.com'],
  ])('answers 400 without calling the application (%s, Host %s)', async (target, host) => {
    expect(await ask(target, host)).toEqual({ status: 400, calls: 0 })
  })

  it.each([new Error('broken'), urlError()])(
    'still answers 500 when the application throws %s',
    async (error) => {
      expect(await ask('/ws', 'example.com', error)).toEqual({ status: 500, calls: 1 })
    }
  )

  it('still accepts a valid upgrade', async () => {
    expect(await ask('/ws', 'example.com')).toEqual({ status: 101, calls: 1 })
  })
})
