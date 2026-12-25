/** @jsxImportSource ../jsx */
import { Hono } from '../hono'
import { ErrorBoundary, Suspense, use } from '../jsx'
import { renderToReadableStream } from '../jsx/streaming'

const later = <T,>(value: T, ms = 5): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms))

const page = async (content: any) => {
  const app = new Hono()
  app.get('/', (c) => c.html(content))
  return await (await app.request('/')).text()
}

const boundaries: [string, (props: { children?: any }) => any][] = [
  ['ErrorBoundary', ({ children }) => <ErrorBoundary fallback={<p>failed</p>}>{children}</ErrorBoundary>],
  ['Suspense', ({ children }) => <Suspense fallback={<p>loading</p>}>{children}</Suspense>],
]

const Comments = async ({ text, ms }: { text: string; ms?: number }) => <p>{await later(text, ms)}</p>

describe.each(boundaries)('use() next to an async component in %s', (_name, Boundary) => {
  it('renders both', async () => {
    const Article = ({ title }: { title: Promise<string> }) => (
      <article>
        <h1>{use(title)}</h1>
        <Comments text='comments' />
      </article>
    )
    expect(
      await page(
        <Boundary>
          <Article title={later('Hello')} />
        </Boundary>
      )
    ).toBe('<article><h1>Hello</h1><p>comments</p></article>')
  })

  it('renders several of them in order', async () => {
    const Article = ({ title, author }: { title: Promise<string>; author: Promise<string> }) => (
      <article>
        <Comments text='slow' ms={30} />
        <h1>{use(title)}</h1>
        <h2>{use(author)}</h2>
        <Comments text='fast' ms={1} />
      </article>
    )
    expect(
      await page(
        <Boundary>
          <Article title={later('Hello')} author={later('Someone', 10)} />
          <footer>end</footer>
        </Boundary>
      )
    ).toBe(
      '<article><p>slow</p><h1>Hello</h1><h2>Someone</h2><p>fast</p></article><footer>end</footer>'
    )
  })

  it('renders an async component that is a direct child', async () => {
    const Title = ({ title }: { title: Promise<string> }) => <h1>{use(title)}</h1>
    expect(
      await page(
        <Boundary>
          <Title title={later('Hello')} />
          <Comments text='comments' />
        </Boundary>
      )
    ).toBe('<h1>Hello</h1><p>comments</p>')
  })

  it('works in a stream', async () => {
    const Article = ({ title }: { title: Promise<string> }) => (
      <article>
        <h1>{use(title)}</h1>
        <Comments text='comments' />
      </article>
    )
    const stream = renderToReadableStream(
      <Boundary>
        <Article title={later('Hello')} />
      </Boundary>
    )
    expect(await new Response(stream).text()).toContain(
      '<article><h1>Hello</h1><p>comments</p></article>'
    )
  })

  it('renders a Suspense inside the async component', async () => {
    const Title = ({ title }: { title: Promise<string> }) => <h1>{use(title)}</h1>
    const Section = async () => {
      await later('')
      return (
        <section>
          <Suspense fallback={<p>wait</p>}>
            <Comments text='inner' />
          </Suspense>
        </section>
      )
    }
    expect(
      await page(
        <Boundary>
          <Title title={later('Hello')} />
          <Section />
        </Boundary>
      )
    ).toBe('<h1>Hello</h1><section><p>inner</p></section>')
  })

  it('escapes the text', async () => {
    const Article = ({ title }: { title: Promise<string> }) => (
      <article>
        <h1>{use(title)}</h1>
        <Comments text='<b>' />
      </article>
    )
    expect(
      await page(
        <Boundary>
          <Article title={later('<i>')} />
        </Boundary>
      )
    ).toBe('<article><h1>&lt;i&gt;</h1><p>&lt;b&gt;</p></article>')
  })
})

describe('an async component that fails next to use()', () => {
  it('shows the fallback of the ErrorBoundary', async () => {
    const Broken = async (): Promise<any> => {
      await later('')
      throw new Error('broken')
    }
    const Article = ({ title }: { title: Promise<string> }) => (
      <article>
        <h1>{use(title)}</h1>
        <Broken />
      </article>
    )
    expect(
      await page(
        <ErrorBoundary fallback={<p>failed</p>}>
          <Article title={later('Hello')} />
        </ErrorBoundary>
      )
    ).toBe('<p>failed</p>')
  })
})
