/** @jsxImportSource ../jsx */
import { JSDOM } from 'jsdom'
import { flushSync, render, useState } from '../jsx/dom'

const permutations = (items: string[]): string[][] =>
  items.length < 2
    ? [items]
    : items.flatMap((item, i) =>
        permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest])
      )

type Wrap = (props: { children?: any }) => any
const same: Wrap = ({ children }) => <>{children}</>
const between: Wrap = ({ children }) => (
  <>
    <li>top</li>
    {children}
    <li>end</li>
  </>
)

// `Inside` is part of the component that reorders the rows. `Outside` is around that component.
const layouts: [string, { Inside: Wrap; Outside: Wrap; top?: string; end?: string }][] = [
  ['an element', { Inside: ({ children }) => <ul>{children}</ul>, Outside: same }],
  ['a fragment', { Inside: same, Outside: same }],
  ['a component with other rows', { Inside: between, Outside: same, top: 'top', end: 'end' }],
  ['a component between other rows', { Inside: same, Outside: between, top: 'top', end: 'end' }],
]

const cases = layouts.flatMap(([name, layout]) => [
  { name, ...layout, nested: false },
  { name: `${name}, with their state in a nested component`, ...layout, nested: true },
])

describe.each(cases)('keyed rows in $name', ({ Inside, Outside, top, end, nested }) => {
  let root: HTMLElement
  let setItems: (items: string[]) => void
  let addOne: Map<string, () => void>
  let hidden: string[] = []

  beforeEach(() => {
    hidden = []
    const { window } = new JSDOM('<html><body><div id="root"></div></body></html>')
    global.requestAnimationFrame = (callback) => setTimeout(callback) as unknown as number
    global.document = window.document
    global.HTMLElement = window.HTMLElement
    global.SVGElement = window.SVGElement
    global.Text = window.Text
    root = window.document.getElementById('root') as HTMLElement
  })

  const start = (items: string[]) => {
    addOne = new Map()
    const Counter = ({ label }: { label: string }) => {
      const [count, setCount] = useState(0)
      addOne.set(label, () => setCount((n) => n + 1))
      return hidden.includes(label) && !count ? null : <li>{`${label}${count}`}</li>
    }
    const Row = nested ? ({ label }: { label: string }) => <Counter label={label} /> : Counter
    const List = () => {
      const [current, set] = useState(items)
      setItems = set
      return (
        <Inside>
          {current.map((label) => (
            <Row key={label} label={label} />
          ))}
        </Inside>
      )
    }
    render(
      <Outside>
        <List />
      </Outside>,
      root
    )
  }

  const shown = () => [...root.querySelectorAll('li')].map((li) => li.textContent)
  const expected = (rows: string[]) => [top, ...rows, end].filter(Boolean)

  it.each(permutations(['a', 'b', 'c', 'd']).map((order) => [order.join(' '), order]))(
    'follow the new order %s when all rows update too',
    (_order, order) => {
      start(['a', 'b', 'c', 'd'])
      flushSync(() => {
        setItems(order as string[])
        addOne.forEach((add) => add())
      })
      expect(shown()).toEqual(expected((order as string[]).map((label) => `${label}1`)))
    }
  )

  it('keep the new order when one row updates later', () => {
    start(['a', 'b', 'c', 'd'])
    flushSync(() => setItems(['b', 'c', 'd', 'a']))
    flushSync(() => addOne.get('a')!())
    expect(shown()).toEqual(expected(['b0', 'c0', 'd0', 'a1']))
  })

  it('show a row in its place when it appears later', () => {
    hidden = ['c']
    start(['a', 'b', 'c'])
    flushSync(() => setItems(['b', 'a', 'c']))
    flushSync(() => addOne.get('c')!())
    expect(shown()).toEqual(expected(['b0', 'a0', 'c1']))
  })

  it('follow the new order when the rows update first', () => {
    start(['x', 'a', 'c'])
    flushSync(() => {
      addOne.forEach((add) => add())
      setItems(['a', 'c', 'x'])
    })
    expect(shown()).toEqual(expected(['a1', 'c1', 'x1']))
  })

  it('follow the new order when the updates are only scheduled', async () => {
    start(['x', 'a', 'c'])
    setItems(['a', 'c', 'x'])
    addOne.forEach((add) => add())
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(shown()).toEqual(expected(['a1', 'c1', 'x1']))
  })

  it('follow each of several reorders', () => {
    start(['a', 'b', 'c'])
    const orders = [
      ['c', 'a', 'b'],
      ['b', 'c', 'a'],
      ['a', 'c', 'b'],
    ]
    orders.forEach((order, i) => {
      flushSync(() => {
        setItems(order)
        addOne.forEach((add) => add())
      })
      expect(shown()).toEqual(expected(order.map((label) => `${label}${i + 1}`)))
    })
  })
})
