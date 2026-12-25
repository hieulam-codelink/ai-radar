import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { getRequestListener } from '../../src'

const serve = async (respond: () => Response, readFirst: boolean) => {
  let seen: string | null | undefined
  const server = createServer(
    getRequestListener(() => {
      const response = respond()
      if (readFirst) {
        seen = response.headers.get('content-type')
      }
      return response
    })
  )
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  try {
    const { port } = server.address() as AddressInfo
    const received = await fetch(`http://127.0.0.1:${port}/`)
    return {
      seen,
      sent: received.headers.get('content-type'),
      status: received.status,
      body: await received.text(),
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
}

describe.each([
  { label: 'sent as it is', readFirst: false },
  { label: 'headers read before sending', readFirst: true },
])('Content-Type of a Blob response, $label', ({ readFirst }) => {
  it('uses the type of the Blob', async () => {
    const blob = () => new Blob(['pixels'], { type: 'image/png' })
    expect(await serve(() => new Response(blob()), readFirst)).toEqual({
      seen: readFirst ? 'image/png' : undefined,
      sent: 'image/png',
      status: 200,
      body: 'pixels',
    })
  })

  it('uses the type of the Blob when other headers are set', async () => {
    const respond = () =>
      new Response(new Blob(['{}'], { type: 'application/json' }), {
        status: 201,
        headers: { 'x-custom': 'yes' },
      })
    expect(await serve(respond, readFirst)).toMatchObject({
      sent: 'application/json',
      status: 201,
    })
  })

  it.each<[string, () => HeadersInit]>([
    ['an object', () => ({ 'Content-Type': 'text/csv' })],
    ['a Headers object', () => new Headers({ 'Content-Type': 'text/csv' })],
    ['pairs', () => [['Content-Type', 'text/csv']]],
  ])('keeps a Content-Type the application sets itself, as %s', async (_, headers) => {
    const respond = () =>
      new Response(new Blob(['a,b'], { type: 'text/plain' }), { headers: headers() })
    expect(await serve(respond, readFirst)).toMatchObject({ sent: 'text/csv', body: 'a,b' })
  })
})
