import { Hono } from 'hono'
import type { Context } from 'hono'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { createAdaptorServer } from '../../src'
import { serveStatic } from '../../src/serve-static'

const text = 'This is hello.txt'
let root: string

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), 'on-found-'))
  writeFileSync(path.join(root, 'hello.txt'), text)
  writeFileSync(path.join(root, 'packed.txt'), text)
  writeFileSync(path.join(root, 'packed.txt.gz'), gzipSync(text))
})

afterAll(() => rmSync(root, { recursive: true, force: true }))

type Answer = { status: number; headers: Record<string, unknown>; body: Buffer }
type Ask = (method: string, url: string, headers: Record<string, string>) => Promise<Answer>

const makeApp = (found: string[]) => {
  const app = new Hono()
  app.use(
    '*',
    serveStatic({
      root,
      precompressed: true,
      onFound: async (file: string, c: Context) => {
        found.push(file)
        c.header('Cache-Control', 'public, max-age=3600')
        await new Promise((resolve) => setTimeout(resolve, 5))
        c.header('X-File', path.basename(file))
        c.header('Content-Type', 'text/custom')
        c.header('Last-Modified', 'Thu, 01 Jan 2026 00:00:00 GMT')
        c.header('Set-Cookie', 'a=1', { append: true })
        c.header('Set-Cookie', 'b=2', { append: true })
      },
    })
  )
  return app
}

const throughServer =
  (app: Hono, options: { overrideGlobalObjects?: boolean }): Ask =>
  async (method, url, headers) => {
    const server = createAdaptorServer({ fetch: app.fetch, ...options })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
    try {
      const { port } = server.address() as AddressInfo
      return await new Promise<Answer>((resolve, reject) => {
        const req = request({ port, host: '127.0.0.1', method, path: url, headers, agent: false }, (res) => {
          const chunks: Buffer[] = []
          res.on('data', (chunk) => chunks.push(chunk))
          res.on('error', reject)
          res.on('end', () =>
            resolve({
              status: res.statusCode as number,
              headers: res.headers,
              body: Buffer.concat(chunks),
            })
          )
        })
        req.on('error', reject)
        req.end()
      })
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
  }

const throughRequest =
  (app: Hono): Ask =>
  async (method, url, headers) => {
    const res = await app.request(url, { method, headers })
    return {
      status: res.status,
      headers: { ...Object.fromEntries(res.headers), 'set-cookie': res.headers.getSetCookie() },
      body: Buffer.from(await res.arrayBuffer()),
    }
  }

// The default server replaces the global Response, so it has to come last.
describe.each<[string, (app: Hono) => Ask]>([
  ['app.request()', throughRequest],
  ['a server with the native Response', (app) => throughServer(app, { overrideGlobalObjects: false })],
  ['a default server', (app) => throughServer(app, {})],
])('headers set in onFound, through %s', (_name, connect) => {
  const ask = async (method: string, url: string, headers: Record<string, string> = {}) => {
    const found: string[] = []
    const answer = await connect(makeApp(found))(method, url, headers)
    expect(found).toHaveLength(1)
    const file = path.basename(found[0])
    expect(answer.headers).toMatchObject({
      'cache-control': 'public, max-age=3600',
      'x-file': file,
      'content-type': 'text/custom',
    })
    expect(answer.headers['last-modified']).toBe('Thu, 01 Jan 2026 00:00:00 GMT')
    expect(answer.headers['set-cookie']).toEqual(['a=1', 'b=2'])
    return { ...answer, file }
  }

  it('are sent with a whole file', async () => {
    const answer = await ask('GET', '/hello.txt')
    expect(answer.status).toBe(200)
    expect(answer.headers['content-length']).toBe(String(text.length))
    expect(answer.body.toString()).toBe(text)
  })

  it('are sent for a HEAD request', async () => {
    const answer = await ask('HEAD', '/hello.txt')
    expect(answer.status).toBe(200)
    expect(answer.headers['content-length']).toBe(String(text.length))
    expect(answer.body).toHaveLength(0)
  })

  it('are sent with a part of a file', async () => {
    const answer = await ask('GET', '/hello.txt', { range: 'bytes=0-3' })
    expect(answer.status).toBe(206)
    expect(answer.headers['content-range']).toBe(`bytes 0-3/${text.length}`)
    expect(answer.headers['content-length']).toBe('4')
    expect(answer.body.toString()).toBe('This')
  })

  it('are sent when the range is outside the file', async () => {
    const answer = await ask('GET', '/hello.txt', { range: 'bytes=100-200' })
    expect(answer.status).toBe(416)
    expect(answer.headers['content-range']).toBe(`bytes */${text.length}`)
  })

  it('are sent with a precompressed file', async () => {
    const answer = await ask('GET', '/packed.txt', { 'accept-encoding': 'gzip' })
    expect(answer.status).toBe(200)
    expect(answer.file).toBe('packed.txt.gz')
    expect(answer.headers['content-encoding']).toBe('gzip')
    expect(answer.body.equals(gzipSync(text))).toBe(true)
  })
})
