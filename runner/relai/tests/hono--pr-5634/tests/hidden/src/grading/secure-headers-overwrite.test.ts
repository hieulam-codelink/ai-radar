import { Hono } from '../hono'
import { NONCE, secureHeaders } from '../middleware/secure-headers'

type Options = Parameters<typeof secureHeaders>[0]

const contentSecurityPolicy = { defaultSrc: ["'self'"], scriptSrc: ["'self'"] }
const configured = "default-src 'self'; script-src 'self'"

const ask = async (options: Options, path: string) => {
  const app = new Hono()
  app.use('*', secureHeaders(options))
  app.use('/strict', secureHeaders({ xFrameOptions: 'DENY', referrerPolicy: 'origin' }))
  app.get('/own', (c) => {
    c.header('Content-Security-Policy', "default-src 'none'")
    c.header('X-Frame-Options', 'DENY')
    return c.html('<p>user content</p>')
  })
  app.get(
    '/raw',
    () =>
      new Response('raw', {
        headers: { 'x-frame-options': 'DENY', 'permissions-policy': 'camera=*' },
      })
  )
  app.get('/plain', (c) => c.text('plain'))
  app.get('/strict', (c) => c.text('strict'))
  return (await app.request(path)).headers
}

describe('the overwrite option of secureHeaders', () => {
  it.each<[string, Options]>([
    ['without the option', { contentSecurityPolicy }],
    ['with overwrite: true', { contentSecurityPolicy, overwrite: true } as Options],
  ])('replaces the headers of the handler %s', async (_name, options) => {
    const headers = await ask(options, '/own')
    expect(headers.get('Content-Security-Policy')).toBe(configured)
    expect(headers.get('X-Frame-Options')).toBe('SAMEORIGIN')
  })

  describe('with overwrite: false', () => {
    const options = {
      contentSecurityPolicy,
      permissionsPolicy: { camera: false },
      overwrite: false,
    } as Options

    it('keeps the headers of the handler and adds the missing ones', async () => {
      const headers = await ask(options, '/own')
      expect(headers.get('Content-Security-Policy')).toBe("default-src 'none'")
      expect(headers.get('X-Frame-Options')).toBe('DENY')
      expect(headers.get('X-Content-Type-Options')).toBe('nosniff')
      expect(headers.get('Permissions-Policy')).toBe('camera=()')
    })

    it('keeps the headers of a Response that the handler built itself', async () => {
      const headers = await ask(options, '/raw')
      expect(headers.get('X-Frame-Options')).toBe('DENY')
      expect(headers.get('Permissions-Policy')).toBe('camera=*')
      expect(headers.get('Content-Security-Policy')).toBe(configured)
    })

    it('keeps the headers of a middleware that is closer to the handler', async () => {
      const headers = await ask(options, '/strict')
      expect(headers.get('X-Frame-Options')).toBe('DENY')
      expect(headers.get('Referrer-Policy')).toBe('origin')
      expect(headers.get('Content-Security-Policy')).toBe(configured)
    })

    it('sets every header when the handler sets none', async () => {
      const headers = await ask(options, '/plain')
      expect(headers.get('Content-Security-Policy')).toBe(configured)
      expect(headers.get('X-Frame-Options')).toBe('SAMEORIGIN')
      expect(headers.get('Strict-Transport-Security')).toBe('max-age=15552000; includeSubDomains')
    })

    it('works with a nonce', async () => {
      const withNonce = {
        contentSecurityPolicy: { scriptSrc: [NONCE] },
        overwrite: false,
      } as Options
      expect((await ask(withNonce, '/plain')).get('Content-Security-Policy')).toMatch(
        /^script-src 'nonce-[^']+'$/
      )
      expect((await ask(withNonce, '/own')).get('Content-Security-Policy')).toBe(
        "default-src 'none'"
      )
    })
  })
})
