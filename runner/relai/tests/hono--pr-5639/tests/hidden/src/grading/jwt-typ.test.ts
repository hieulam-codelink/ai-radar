import { createHmac, generateKeyPairSync, sign } from 'node:crypto'
import { Hono } from '../hono'
import { jwk } from '../middleware/jwk'
import { jwt, verify, verifyWithJwks } from '../middleware/jwt'

const secret = 'a-secret'
const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const keys = [{ ...pair.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'ES256' }] as any

const base64Url = (value: string | Buffer) => Buffer.from(value).toString('base64url')
const part = (value: unknown) => base64Url(JSON.stringify(value))

/** A token signed with the secret. Without `typ`, its header has none. */
const token = (typ?: unknown, more = {}) => {
  const input = `${part({ alg: 'HS256', typ, ...more })}.${part({ sub: 'alice' })}`
  return `${input}.${base64Url(createHmac('sha256', secret).update(input).digest())}`
}

/** A token signed with the key pair. */
const keyToken = (typ?: unknown, more = {}) => {
  const input = `${part({ alg: 'ES256', kid: 'k1', typ, ...more })}.${part({ sub: 'alice' })}`
  const signature = sign('sha256', Buffer.from(input), {
    key: pair.privateKey,
    dsaEncoding: 'ieee-p1363',
  })
  return `${input}.${base64Url(signature)}`
}

const viaVerify = (typ: unknown, expected?: unknown) =>
  verify(token(typ), secret, { alg: 'HS256', ...(expected ? { typ: expected } : {}) } as any)
const viaJwks = (typ: unknown, expected?: unknown) =>
  verifyWithJwks(keyToken(typ), {
    keys,
    allowedAlgorithms: ['ES256'],
    ...(expected ? { verification: { typ: expected } as any } : {}),
  })

describe.each([
  ['verify', viaVerify],
  ['verifyWithJwks', viaJwks],
])('the typ option of %s', (_name, check) => {
  const accepts = async (typ: unknown, expected?: unknown) =>
    expect(await check(typ, expected)).toEqual({ sub: 'alice' })
  const rejects = (typ: unknown, expected?: unknown) =>
    expect(check(typ, expected)).rejects.toMatchObject({ name: 'JwtHeaderInvalid' })

  it('accepts the expected type', async () => {
    await accepts('at+jwt', 'at+jwt')
    await accepts('JWT', 'JWT')
  })

  it('rejects another type, and a token without one', async () => {
    await rejects('JWT', 'at+jwt')
    await rejects('secevent+jwt', 'at+jwt')
    await rejects(undefined, 'at+jwt')
    await rejects(undefined, 'JWT')
    await rejects(1, 'at+jwt')
    await rejects('text/at+jwt', 'at+jwt')
  })

  it('accepts any type of a list', async () => {
    await accepts('at+jwt', ['JWT', 'at+jwt'])
    await accepts('JWT', ['JWT', 'at+jwt'])
    await rejects('secevent+jwt', ['JWT', 'at+jwt'])
    await rejects(undefined, ['JWT', 'at+jwt'])
  })

  it('ignores case and the application/ prefix on both sides', async () => {
    await accepts('AT+JWT', 'at+jwt')
    await accepts('application/at+jwt', 'at+jwt')
    await accepts('at+jwt', 'application/at+jwt')
    await accepts('at+jwt', ['JWT', 'Application/AT+JWT'])
  })

  it('accepts only JWT or no type without the option', async () => {
    await accepts(undefined)
    await accepts('JWT')
    await accepts('jwt')
    await accepts('application/jwt')
    await rejects('at+jwt')
    await rejects(1)
    await rejects(null)
  })
})

it('still rejects a crit header when typ is set', async () => {
  await expect(
    verify(token('at+jwt', { crit: ['exp'] }), secret, { alg: 'HS256', typ: 'at+jwt' } as any)
  ).rejects.toMatchObject({ name: 'JwtHeaderInvalid' })
  await expect(
    verifyWithJwks(keyToken('at+jwt', { crit: ['exp'] }), {
      keys,
      allowedAlgorithms: ['ES256'],
      verification: { typ: 'at+jwt' } as any,
    })
  ).rejects.toMatchObject({ name: 'JwtHeaderInvalid' })
})

describe('the typ option of the middleware', () => {
  const status = async (middleware: any, value: string) => {
    const app = new Hono()
    app.use(middleware)
    app.get('/', (c) => c.text('ok'))
    return (await app.request('/', { headers: { Authorization: `Bearer ${value}` } })).status
  }

  it('works in jwt()', async () => {
    const expecting = jwt({ secret, alg: 'HS256', verification: { typ: 'at+jwt' } as any })
    expect(await status(expecting, token('at+jwt'))).toBe(200)
    expect(await status(expecting, token('JWT'))).toBe(401)
    expect(await status(expecting, token())).toBe(401)
    expect(await status(jwt({ secret, alg: 'HS256' }), token('at+jwt'))).toBe(401)
    expect(await status(jwt({ secret, alg: 'HS256' }), token('JWT'))).toBe(200)
  })

  it('works in jwk()', async () => {
    const expecting = jwk({ keys, alg: ['ES256'], verification: { typ: 'at+jwt' } as any })
    expect(await status(expecting, keyToken('at+jwt'))).toBe(200)
    expect(await status(expecting, keyToken('JWT'))).toBe(401)
    expect(await status(jwk({ keys, alg: ['ES256'] }), keyToken('at+jwt'))).toBe(401)
  })
})
