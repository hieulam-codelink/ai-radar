import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { type Finding, get, type Health, post, type Result, type SlackStatus, type Status, when } from './api'
import { Group } from './parts'

/** The categories, in order. Rename one by changing its `name`. */
const categories = [
  { id: 'highlights', name: 'Highlights', about: 'The most important items, picked by simple rules. Each one says why.' },
  { id: 'cross-checked', name: 'Cross-checked', about: 'Scores compared across two or more independent sources. Not tested by us yet.' },
  { id: 'models', name: 'Models', about: 'New models, and new or changed scores.' },
  { id: 'tools', name: 'Tools', about: 'New versions of harnesses and test tools.' },
  { id: 'news', name: 'News', about: 'Posts from vendors and researchers, not checked by us.' },
  { id: 'done', name: 'Done', about: 'What you sent or skipped.' },
] as const
type Category = (typeof categories)[number]['id']

const kindOf: Record<Exclude<Category, 'highlights' | 'cross-checked' | 'done'>, Finding['kind'][]> = { models: ['build', 'score', 'model'], tools: ['tool'], news: ['news'] }

type Entry = Finding | Result
type Data = { fresh: Finding[]; chosen: Finding[]; done: Finding[]; results: Result[]; health: Health; slack: SlackStatus }

const load = async (): Promise<Data> => {
  const list = (status: Status) => get<Finding[]>(`/api/findings?status=${status}`)
  const [fresh, chosen, sent, skipped, results, health, slack] = await Promise.all([
    list('new'), list('approved'), list('shared'), list('rejected'), get<Result[]>('/api/results'), get<Health>('/api/health'), get<SlackStatus>('/api/slack'),
  ])
  return { fresh, chosen, done: [...sent, ...skipped], results, health, slack }
}

function entriesFor(category: Category, { fresh, done, results }: Data): Entry[] {
  if (category === 'highlights') return [...results.filter((r) => r.status === 'new'), ...fresh.filter((f) => f.kind !== 'result')].filter((e) => e.highlight)
  if (category === 'cross-checked') return results
  if (category === 'done') return done
  return kindOf[category].flatMap((kind) => fresh.filter((f) => f.kind === kind))
}

const Item = ({ item, why, children }: { item: Entry; why?: boolean; children: ReactNode }) => (
  <li>
    <div>
      <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
      {item.summary && <p>{item.summary}</p>}
      <p className="note">{[why && item.highlight, 'source' in item && item.kind !== 'result' && item.source, item.published_on].filter(Boolean).join(', ')}</p>
    </div>
    <div className="actions">{children}</div>
  </li>
)

export function Findings() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [category, setCategory] = useState<Category>('highlights')

  const refresh = useCallback(() => load().then(setData), [])
  useEffect(() => { refresh().catch((e: Error) => setError(e.message)) }, [refresh])

  const act = async (work: () => Promise<string>) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      setNotice(await work())
    } catch (e) {
      setError((e as Error).message)
    }
    await refresh().catch((e: Error) => setError(e.message))
    setBusy(false)
  }

  const decide = (item: Entry, status: Exclude<Status, 'shared'>) =>
    act(async () => {
      if ('id' in item) await post(`/api/findings/${item.id}/decision`, { status })
      else await post('/api/results/decision', { model_id: item.model_id, benchmark_id: item.benchmark_id, status })
      return `${status === 'approved' ? 'Chosen for Slack' : status === 'rejected' ? 'Skipped' : 'Moved back'}: ${item.title}`
    })

  const collect = () =>
    act(async () => {
      const results = await post<{ name: string; ok: boolean; findings?: number }[]>('/api/collect')
      const broken = results.filter((r) => !r.ok).map((r) => r.name)
      const found = results.reduce((sum, r) => sum + (r.findings ?? 0), 0)
      return `${found} new ${found === 1 ? 'item' : 'items'}.${broken.length ? ` Not working: ${broken.join(', ')}.` : ''}`
    })

  const send = (ids: number[]) =>
    act(async () => {
      const { sent } = await post<{ sent: number }>('/api/slack/send', { ids })
      return `${sent} ${sent === 1 ? 'item' : 'items'} sent to Slack.`
    })

  const current = categories.find((c) => c.id === category)!
  const entries = data ? entriesFor(category, data) : []

  const actions = (item: Entry) => {
    if (item.status === 'shared') return <span>Sent</span>
    if (item.status === 'approved') return <span>Chosen</span>
    if (category === 'done') return <button type="button" disabled={busy} aria-label={`Move back: ${item.title}`} onClick={() => decide(item, 'new')}>Move back</button>
    return (
      <>
        <button type="button" className="main" disabled={busy} aria-label={`Choose for Slack: ${item.title}`} onClick={() => decide(item, 'approved')}>For Slack</button>
        {item.status === 'new' && category !== 'cross-checked' && <button type="button" disabled={busy} aria-label={`Skip: ${item.title}`} onClick={() => decide(item, 'rejected')}>Skip</button>}
      </>
    )
  }

  return (
    <>
      <header>
        <h1>Findings</h1>
        <p>You choose what goes to Slack. Nothing is sent until you press Send.</p>
      </header>
      <main>
        <div className="status">
          <p>
            {data?.health.last_collected_at && `Last collected ${when(data.health.last_collected_at)}. `}
            {data?.health.next_run_at && `Next: ${when(data.health.next_run_at)}.`}
          </p>
          <button type="button" disabled={busy || !data} onClick={collect}>Collect now</button>
        </div>
        <p role="status" className="message">{busy ? 'Working…' : notice}</p>
        {error && <p role="alert" className="message error">{error}</p>}

        {data && (
          <>
            {data.chosen.length > 0 && (
              <Group title={`Ready for Slack (${data.chosen.length})`} goal="Check the message, then send it.">
                <div className="ready">
                  <ul className="items">
                    {data.chosen.map((item) => (
                      <Item key={item.id} item={item}>
                        <button type="button" disabled={busy} aria-label={`Move back: ${item.title}`} onClick={() => decide(item, 'new')}>Move back</button>
                      </Item>
                    ))}
                  </ul>
                  <details>
                    <summary>See the exact message</summary>
                    <pre>{data.slack.message}</pre>
                  </details>
                  {data.slack.connected ? (
                    <button type="button" className="main" disabled={busy} onClick={() => send(data.slack.ids)}>
                      Send {data.slack.ids.length === data.chosen.length ? '' : 'the first '}{data.slack.ids.length} to Slack
                    </button>
                  ) : (
                    <p>Slack isn’t connected yet. Your choices are saved until it is.</p>
                  )}
                </div>
              </Group>
            )}

            <nav className="categories" aria-label="Categories">
              {categories.map((c) => (
                <button key={c.id} type="button" aria-pressed={c.id === category} onClick={() => setCategory(c.id)}>
                  {c.name} <span>{entriesFor(c.id, data).length}</span>
                </button>
              ))}
            </nav>
            <h2 className="category">{current.name}</h2>
            <p className="about">{current.about}</p>
            {entries.length === 0 && <p className="about">Nothing here right now.</p>}
            <ul className="items">
              {entries.map((item) => <Item key={item.title + item.url} item={item} why={category === 'highlights'}>{actions(item)}</Item>)}
            </ul>
          </>
        )}
      </main>
    </>
  )
}
