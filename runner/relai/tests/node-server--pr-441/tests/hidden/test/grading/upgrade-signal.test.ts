import { Hono } from 'hono'
import { WebSocket, WebSocketServer } from 'ws'
import { connect } from 'node:net'
import type { AddressInfo, Socket } from 'node:net'
import { createAdaptorServer, upgradeWebSocket } from '../../src'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const until = async (check: () => boolean) => {
  for (let i = 0; i < 100 && !check(); i++) {
    await wait(10)
  }
  return check()
}

describe('the signal of a WebSocket upgrade request', () => {
  const signals = new Map<string, AbortSignal>()
  const release = new Map<string, () => void>()
  let server: ReturnType<typeof createAdaptorServer>
  let port: number
  let sockets: Socket[]

  beforeEach(async () => {
    signals.clear()
    release.clear()
    sockets = []
    const app = new Hono()
    app.use('/:mode/:name', async (c, next) => {
      const { mode, name } = c.req.param()
      signals.set(name, c.req.raw.signal)
      if (mode === 'slow') {
        await new Promise<void>((resolve) => release.set(name, resolve))
      }
      return mode === 'refuse' ? c.text('no', 403) : next()
    })
    app.get(
      '/:mode/:name',
      upgradeWebSocket(() => ({}))
    )
    server = createAdaptorServer({
      fetch: app.fetch,
      websocket: { server: new WebSocketServer({ noServer: true }) },
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
    port = (server.address() as AddressInfo).port
  })

  afterEach(async () => {
    release.forEach((go) => go())
    sockets.forEach((socket) => socket.destroy())
    await new Promise<void>((resolve) => server.close(() => resolve()))
  })

  const upgrade = (target: string) => {
    const socket = connect(port, '127.0.0.1', () => {
      socket.write(
        `GET ${target} HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
          'Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n'
      )
    })
    const client = { socket, answer: '' }
    socket.on('data', (chunk) => (client.answer += chunk))
    socket.on('error', () => {})
    sockets.push(socket)
    return client
  }

  it('aborts when the client disconnects while the application is running', async () => {
    const { socket } = upgrade('/slow/a')
    expect(await until(() => release.has('a'))).toBe(true)
    expect(signals.get('a')?.aborted).toBe(false)
    socket.resetAndDestroy()
    expect(await until(() => signals.get('a')?.aborted === true)).toBe(true)
  })

  it('aborts only for the client that disconnected', async () => {
    const gone = upgrade('/slow/gone')
    const stays = upgrade('/slow/stays')
    expect(await until(() => release.size === 2)).toBe(true)
    gone.socket.resetAndDestroy()
    expect(await until(() => signals.get('gone')?.aborted === true)).toBe(true)
    expect(signals.get('stays')?.aborted).toBe(false)
    release.get('stays')?.()
    expect(await until(() => stays.answer.startsWith('HTTP/1.1 101'))).toBe(true)
    expect(signals.get('stays')?.aborted).toBe(false)
  })

  it('does not abort after the application refused the upgrade', async () => {
    const client = upgrade('/refuse/b')
    expect(await until(() => client.answer.startsWith('HTTP/1.1 403'))).toBe(true)
    client.socket.resetAndDestroy()
    await wait(100)
    expect(signals.get('b')?.aborted).toBe(false)
  })

  it('does not abort when an open WebSocket is closed later', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/open/c`)
    await new Promise((resolve, reject) => {
      ws.on('open', resolve)
      ws.on('error', reject)
    })
    const closed = new Promise((resolve) => ws.on('close', resolve))
    ws.close()
    await closed
    await wait(100)
    expect(signals.get('c')?.aborted).toBe(false)
  })
})
