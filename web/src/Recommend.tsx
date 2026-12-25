import { useEffect, useMemo, useState } from 'react'
import { type BoardData, get, post } from './api'

type Domain = 'coding' | 'terminal' | 'security' | 'medical' | 'other'
type Allow = 'all' | 'open' | 'available' | 'openai-or-open'
type Tier = 'any' | 'flagship' | 'other'
type Goal = 'value' | 'budget' | 'capability'
type Pick = {
  title: string
  vendor: string
  open_weight: 0 | 1 | null
  flagship: boolean
  public_score: number
  our_score: number | null
  combined: number
  cost: number | null
  reason: string
}
type Answer = {
  note: string
  flagship_rule: string
  pick: Pick | null
  close: Pick | null
  ranked: Pick[]
  unmatched: string[]
  left_out: { title: string; reason: string }[]
}

const presets: [string, Allow, string[]][] = [
  ['All models', 'all', []],
  ['OpenAI only', 'all', ['OpenAI']],
  ['Anthropic only', 'all', ['Anthropic']],
  ['OpenAI and open-weight', 'openai-or-open', []],
  ['Open-weight only', 'open', []],
  ['Available only', 'available', []],
]

const money = (n: number | null) => (n == null ? 'cost unknown' : `$${n.toFixed(2)}`)
const weights = (value: 0 | 1 | null) => (value === 1 ? 'Open-weight' : value === 0 ? 'Available' : 'Unknown weights')

export function Recommend() {
  const [vendors, setVendors] = useState<string[]>([])
  const [domain, setDomain] = useState<Domain>('coding')
  const [allow, setAllow] = useState<Allow>('all')
  const [providers, setProviders] = useState<string[]>([])
  const [tier, setTier] = useState<Tier>('any')
  const [goal, setGoal] = useState<Goal>('value')
  const [list, setList] = useState('')
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [error, setError] = useState('')

  const models = useMemo(() => list.split(/\n|,/).map((item) => item.trim()).filter(Boolean), [list])
  const preset = presets.find(([, nextAllow, nextProviders]) => nextAllow === allow && nextProviders.join() === providers.join())?.[0] ?? ''

  useEffect(() => {
    get<BoardData>('/api/board').then((board) => {
      setVendors([...new Set(board.models.map((model) => model.vendor))].sort())
    }, (e: Error) => setError(e.message))
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      post<Answer>('/api/recommend', { domain, providers, allow, tier, goal, models }).then((next) => {
        setAnswer(next)
        setError('')
      }, (e: Error) => setError(e.message))
    }, 150)
    return () => clearTimeout(timer)
  }, [domain, providers, allow, tier, goal, models])

  const choosePreset = (nextAllow: Allow, nextProviders: string[]) => {
    setAllow(nextAllow)
    setProviders(nextProviders)
  }

  return (
    <div className="recommend">
      <p>With no extra input, this gives one best choice. Choose all-around value, budget first, or maximum capability. Add a provider, a model tier, a domain, or a list to compare.</p>
      <div className="filters" role="group" aria-label="Recommendation constraints">
        <label>Pick for
          <select value={goal} onChange={(e) => setGoal(e.target.value as Goal)}>
            <option value="value">All-around value</option>
            <option value="budget">Budget first</option>
            <option value="capability">Maximum capability</option>
          </select>
        </label>
        <label>Project domain
          <select value={domain} onChange={(e) => setDomain(e.target.value as Domain)}>
            <option value="coding">Coding</option>
            <option value="terminal">Terminal work</option>
            <option value="security">Security</option>
            <option value="medical">Medical</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>Model tier
          <select value={tier} onChange={(e) => setTier(e.target.value as Tier)}>
            <option value="any">Any model</option>
            <option value="flagship">Flagship only</option>
            <option value="other">No flagship</option>
          </select>
        </label>
        <label>Provider
          <select value={providers.length === 1 && allow === 'all' ? providers[0] : ''} onChange={(e) => choosePreset('all', e.target.value ? [e.target.value] : [])}>
            <option value="">All providers</option>
            {vendors.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
      </div>
      <div className="bench-switch" role="group" aria-label="Provider presets">
        {presets.map(([name, nextAllow, nextProviders]) => (
          <button key={name} type="button" aria-pressed={preset === name} onClick={() => choosePreset(nextAllow, nextProviders)}>{name}</button>
        ))}
      </div>
      <label className="recommend-list">Models to compare
        <textarea value={list} onChange={(e) => setList(e.target.value)} placeholder="One model per line. Leave empty for one best choice." rows={4} />
      </label>
      {error && <p role="alert">Can’t recommend a model: {error}</p>}
      {answer && (
        <>
          <p className="note">{answer.note}</p>
          <p className="note">{answer.flagship_rule}</p>
          {answer.pick ? (
            <article className="pick">
              <p className="note">{models.length ? 'First in our order' : 'Best choice'}</p>
              <h4>{answer.pick.title}</h4>
              <p>{answer.pick.vendor} · {weights(answer.pick.open_weight)} · {answer.pick.flagship ? 'Flagship' : 'Not flagship'}</p>
              <p>Public score {answer.pick.public_score.toFixed(1)}{answer.pick.our_score == null ? '' : ` · Our score ${answer.pick.our_score.toFixed(1)} · Combined ${answer.pick.combined.toFixed(1)}`} · {money(answer.pick.cost)}</p>
              <p>{answer.pick.reason}</p>
            </article>
          ) : (
            <p>No model meets these constraints.</p>
          )}
          {answer.close && (
            <p>Close and cheaper: {answer.close.title}, score {answer.close.combined.toFixed(1)}, {money(answer.close.cost)}.</p>
          )}
          {answer.ranked.length > 1 && (
            <div className="scroll" role="region" aria-label="Recommended order" tabIndex={0}>
              <table>
                <thead><tr><th scope="col">Order</th><th scope="col">Model</th><th scope="col">Provider</th><th scope="col">Score</th><th scope="col">Cost</th></tr></thead>
                <tbody>
                  {answer.ranked.map((row, i) => (
                    <tr key={row.title}>
                      <td>{i + 1}</td>
                      <th scope="row">{row.title}</th>
                      <td>{row.vendor}</td>
                      <td>{row.combined.toFixed(1)}</td>
                      <td>{money(row.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {answer.unmatched.length > 0 && <p>Not found in this board: {answer.unmatched.join(', ')}</p>}
          {answer.left_out.length > 0 && (
            <details>
              <summary>Left out ({answer.left_out.length})</summary>
              <ul>{answer.left_out.slice(0, 40).map((row) => <li key={`${row.title}-${row.reason}`}>{row.title}: {row.reason}</li>)}</ul>
            </details>
          )}
        </>
      )}
    </div>
  )
}
