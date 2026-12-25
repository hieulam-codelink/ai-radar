import { createServer, request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { getRequestListener } from '../../src'

type Answer = { status: number; body: string; complete: boolean; firstChunkAfter: number }

const encode = (text: string) => new TextEncoder().encode(text)
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const ask = async (respond: () => Response | Promise<Response>): Promise<Answer> => {
  // Without the override, `new Response()` is the one built into Node.js.
  const server = createServer(getRequestListener(respond, { overrideGlobalObjects: false }))
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  try {
    const { port } = server.address() as AddressInfo
    return await new Promise<Answer>((resolve, reject) => {
      const started = Date.now()
      const req = request({ port, host: '127.0.0.1', agent: false }, (res) => {
        let body = ''
        let firstChunkAfter = -1
        res.on('data', (chunk) => {
          if (firstChunkAfter === -1) {
            firstChunkAfter = Date.now() - started
          }
          body += chunk
        })
        res.on('error', () => {})
        res.on('close', () =>
          resolve({ status: res.statusCode as number, body, complete: res.complete, firstChunkAfter })
        )
      })
      req.on('error', reject)
      req.setTimeout(3000, () => req.destroy(new Error('no answer')))
      req.end()
    })
  } finally {
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

const failing = (chunks: string[], init?: ResponseInit) =>
  new Response(
    new ReadableStream({
      start(controller) {
        chunks.forEach((chunk) => controller.enqueue(encode(chunk)))
        controller.error(new Error('failed'))
      },
    }),
    init
  )

describe('a response body that fails', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('answers 500 when it fails before its first chunk', async () => {
    expect(await ask(() => failing([]))).toMatchObject({ status: 500, complete: true })
  })

  it('answers 500 when it fails on the first read', async () => {
    const respond = () =>
      new Response(
        new ReadableStream({
          pull() {
            throw new Error('failed')
          },
        })
      )
    expect(await ask(respond)).toMatchObject({ status: 500, complete: true })
  })

  it('answers 500 when it fails right after its first chunk', async () => {
    const respond = () => {
      let count = 0
      return new Response(
        new ReadableStream({
          pull(controller) {
            if (count++) {
              throw new Error('failed')
            }
            controller.enqueue(encode('partial'))
          },
        })
      )
    }
    const answer = await ask(respond)
    expect(answer).toMatchObject({ status: 500, complete: true })
    expect(answer.body).not.toContain('partial')
  })

  it('answers 500 when the application is async', async () => {
    const respond = async () => {
      await wait(5)
      return failing([], { status: 201, headers: { 'X-App': 'yes' } })
    }
    expect(await ask(respond)).toMatchObject({ status: 500, complete: true })
  })

  it('answers 500 when the application set a Content-Length', async () => {
    expect(await ask(() => failing([], { headers: { 'Content-Length': '7' } }))).toMatchObject({ status: 500, complete: true })
  })

  it('still sends the first chunk at once, and cuts the response off when it fails later', async () => {
    const respond = () =>
      new Response(
        new ReadableStream({
          async start(controller) {
            controller.enqueue(encode('first'))
            await wait(600)
            controller.error(new Error('failed'))
          },
        })
      )
    const answer = await ask(respond)
    expect(answer.status).toBe(200)
    expect(answer.body).toContain('first')
    expect(answer.firstChunkAfter).toBeLessThan(400)
    expect(answer.complete).toBe(false)
  })

  it('still sends a healthy body completely', async () => {
    const answer = await ask(() => new Response('hello', { status: 201 }))
    expect(answer).toMatchObject({ status: 201, body: 'hello', complete: true })
  })
})
