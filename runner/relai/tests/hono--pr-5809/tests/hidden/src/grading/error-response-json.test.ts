import { DetailedError, parseResponse } from '../client'

const respond = (body: string | null, status: number, type = 'application/json') =>
  new Response(body, { status, statusText: 'Status Text', headers: { 'Content-Type': type } })
const failure = async (response: Response) => {
  try {
    await parseResponse(Promise.resolve(response) as any)
  } catch (error) {
    return error as DetailedError
  }
  throw new Error('parseResponse() did not throw')
}

describe('parseResponse with an error response', () => {
  const html = '<html>502 Bad Gateway</html>'

  it.each([
    ['application/json', html],
    ['application/json; charset=utf-8', html],
    ['application/problem+json', html],
    ['application/json', '{"error": "cut o'],
    ['application/json', ''],
  ])('keeps the status and the text of an invalid body (%s, %j)', async (type, body) => {
    const error = await failure(respond(body, 502, type))
    expect(error).toBeInstanceOf(DetailedError)
    expect(error).toMatchObject({
      name: 'DetailedError',
      message: '502 Status Text',
      statusCode: 502,
      detail: { data: body, statusText: 'Status Text' },
    })
  })

  it.each([
    ['{"error":"no"}', { error: 'no' }],
    ['["a","b"]', ['a', 'b']],
    ['"text"', 'text'],
    ['null', null],
  ])('still parses the valid body %s', async (body, data) => {
    const error = await failure(respond(body, 500))
    expect(error).toBeInstanceOf(DetailedError)
    expect(error.statusCode).toBe(500)
    expect(error.detail.data).toEqual(data)
  })

  it('has no data when there is no body', async () => {
    const error = await failure(respond(null, 502))
    expect(error.statusCode).toBe(502)
    expect(error.detail.data).toBeUndefined()
  })

  it('keeps JSON that is sent as text as text', async () => {
    const error = await failure(respond('{"error":"no"}', 500, 'text/plain'))
    expect(error.detail.data).toBe('{"error":"no"}')
  })
})

describe('parseResponse with a successful response', () => {
  it('still parses a valid body', async () => {
    expect(await parseResponse(respond('{"ok":true}', 200) as any)).toEqual({ ok: true })
  })

  it.each(['<html>', '{"a":', ''])('still fails when the body is %j', async (body) => {
    const error = await failure(respond(body, 200))
    expect(error.name).toBe('SyntaxError')
  })
})
