import { useEffect, useMemo, useState } from 'react'
import { type BoardData, type BoardRow, get } from './api'
import { Chart } from './Chart'

const CURSORBENCH = 'https://cursor.com/cursorbench'
const colors = ['#0b6ea8', '#c2410c', '#047857', '#7c3aed', '#be123c', '#0f766e', '#a16207', '#1d4ed8', '#9f1239', '#365314']

type Weights = 'all' | 'open' | 'available'
type Axis = 'price' | 'cost' | 'ours'

const colorOf = (vendor: string, vendors: string[]) => colors[Math.max(0, vendors.indexOf(vendor)) % colors.length]
const titleOf = (row: BoardRow) => `${row.name}${row.effort ? ` ${row.effort}` : ''}`

function matches(row: BoardRow, weights: Weights, vendor: string, query: string) {
  if (weights === 'open' && row.open_weight !== 1) return false
  if (weights === 'available' && row.open_weight !== 0) return false
  if (vendor && row.vendor !== vendor) return false
  return !query || `${titleOf(row)} ${row.vendor}`.toLowerCase().includes(query)
}

export function Board() {
  const [data, setData] = useState<BoardData | null>(null)
  const [error, setError] = useState('')
  const [weights, setWeights] = useState<Weights>('all')
  const [vendor, setVendor] = useState('')
  const [benchmark, setBenchmark] = useState('cursorbench-4.1')
  const [label, setLabel] = useState('')
  const [query, setQuery] = useState('')
  const [axis, setAxis] = useState<Axis>('cost')
  const [oursOnly, setOursOnly] = useState(false)
  const [listOpen, setListOpen] = useState(false)

  useEffect(() => {
    get<BoardData>('/api/board').then((board) => {
      setData(board)
      if (!board.benchmarks.some((b) => b.id === 'cursorbench-4.1') && board.benchmarks[0]) setBenchmark(board.benchmarks[0].id)
    }, (e: Error) => setError(e.message))
  }, [])

  const cursor = benchmark === 'cursorbench-4.1'
  const vendors = useMemo(() => [...new Set((data?.rows[benchmark] ?? []).map((row) => row.vendor))].sort(), [data, benchmark])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data?.rows[benchmark] ?? [])
      .filter((row) => matches(row, weights, vendor, q))
      .filter((row) => !label || row.label === label)
      .filter((row) => !oursOnly || row.ours)
      .sort((a, b) => b.score - a.score || titleOf(a).localeCompare(titleOf(b)))
  }, [data, weights, vendor, benchmark, label, query, oursOnly])

  if (error) return <p role="alert">Can’t load the scores: {error}</p>
  if (!data) return <p>Loading…</p>

  const labels = [...new Set((data.rows[benchmark] ?? []).map((row) => row.label))]
  const current = data.benchmarks.find((b) => b.id === benchmark)

  return (
    <div className="board">
      <div className="board-grid">
        <section className="pane cursorbench">
          <div className="pane-head">
            <h4>CursorBench 4.1</h4>
            <a href={CURSORBENCH} target="_blank" rel="noreferrer">Open CursorBench</a>
          </div>
          <p>Cursor’s public board: score, cost, tokens and steps for each model and effort. Higher scores are better.</p>
          <p className="note">The live page stays on cursor.com. Our chart and table can show the same CursorBench scores, or switch to Terminal-Bench and FrontierCode.</p>
          <a className="open-board" href={CURSORBENCH} target="_blank" rel="noreferrer">Show CursorBench 4.1</a>
          <details className="learn">
            <summary>What we learned from CursorBench</summary>
            <p>A coding-agent score is useful when the tasks, the grading, and later real use match the work people actually ask for. Source: <a href="https://cursor.com/blog/cursorbench" target="_blank" rel="noreferrer">How we compare model quality in Cursor</a>.</p>
            <p>Public tests can miss the work. CursorBench uses real sessions, short prompts, and harder multi-file tasks. Score is not the whole choice: read it with cost.</p>
            <figure className="learn-chart">
              <img src="/cursorbench-arrows.png" alt="CursorBench 4.1 score against average cost per task, with three arrows pointing to Gemini Neon, Opus 5.6, and GPT-6.2 Sol." />
              <figcaption>Three arrows from a lower-score, higher-cost start. Left: Gemini Neon. Middle: Opus 5.6. Right: GPT-6.2 Sol.</figcaption>
            </figure>
            <p><strong>How to read the chart.</strong> Higher on the chart is a better CursorBench 4.1 score. Cost runs from about $16 on the left to $0 on the right, so further right is cheaper. The best corner is top-right: high score and low cost.</p>
            <p><strong>The three arrows.</strong> They start near the same lower-left point. The middle arrow, to Opus 5.6 Low, is the longest. The right arrow, to GPT-6.2 Sol Medium, is second. The left arrow, to Gemini Neon High, is the shortest.</p>
            <ul>
              <li>Opus 5.6 Low: 58.9% at $2.27. Best balance of score and cost.</li>
              <li>Gemini Neon High: 63.7% at $6.54. Higher score, about three times the cost.</li>
              <li>GPT-6.2 Sol Medium: 50.5% at $0.79. Lowest cost, lower score.</li>
            </ul>
            <p>The longest arrow is the better pick when you want both score and cost. The shortest arrow can still be the right pick if the extra score matters more than the extra cost. Arrow length mixes percent and dollars, so read the score and the cost as well as the length.</p>
          </details>
        </section>

        <section className="pane">
          <div className="pane-head">
            <h4>Our board</h4>
            <span>{shown.length} {cursor ? 'results' : 'models'}</span>
          </div>
          <div className="bench-switch" role="group" aria-label="Score source">
            {data.benchmarks.map((b) => (
              <button key={b.id} type="button" aria-pressed={benchmark === b.id} onClick={() => { setBenchmark(b.id); setLabel(''); setAxis(b.id === 'cursorbench-4.1' ? 'cost' : 'price') }}>
                {b.name}{b.version ? ` ${b.version}` : ''}
              </button>
            ))}
          </div>
          <div className="filters" role="group" aria-label="Filter models">
            {([['all', 'All models'], ['open', 'Open-weight only'], ['available', 'Available models only']] as const).map(([id, name]) => (
              <button key={id} type="button" aria-pressed={weights === id} onClick={() => setWeights(id)}>{name}</button>
            ))}
            <label>Provider
              <select value={vendor} onChange={(e) => setVendor(e.target.value)}>
                <option value="">All providers</option>
                {vendors.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
            <label>Label
              <select value={label} onChange={(e) => setLabel(e.target.value)}>
                <option value="">All labels</option>
                {labels.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
            <label>Chart x-axis
              <select value={axis} onChange={(e) => setAxis(e.target.value as Axis)}>
                {cursor && <option value="cost">Cost per task</option>}
                {!cursor && <option value="price">Output price</option>}
                <option value="ours">Our cost per task</option>
              </select>
            </label>
            <label className="search">Find
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Model or provider" />
            </label>
            <button type="button" aria-pressed={oursOnly} onClick={() => setOursOnly((v) => !v)}>Our runs only</button>
          </div>
          <Chart rows={shown} axis={axis} scoreLabel={`${current?.name ?? 'Score'}${current?.version ? ` ${current.version}` : ''} score`} colorOf={(name) => colorOf(name, vendors)} />
          <ul className="legend">
            {vendors.filter((name) => shown.some((row) => row.vendor === name)).map((name) => (
              <li key={name}><i style={{ background: colorOf(name, vendors) }} />{name}</li>
            ))}
          </ul>
        </section>
      </div>

      <div className="model-list">
        <button type="button" aria-expanded={listOpen} aria-controls="model-list" onClick={() => setListOpen((open) => !open)}>
          {listOpen ? 'Hide model list' : 'Show model list'} ({shown.length})
        </button>
        {listOpen && (
          <div className="scroll" id="model-list" role="region" aria-label={current ? `${current.name} results` : 'All models'} tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  {cursor && <th scope="col">Effort</th>}
                  <th scope="col">Provider</th>
                  <th scope="col">Weights</th>
                  <th scope="col">Score</th>
                  {cursor ? <th scope="col">Cost / task</th> : <th scope="col">Label</th>}
                  {cursor ? <th scope="col">Tokens / task</th> : <th scope="col">Output price</th>}
                  {cursor ? <th scope="col">Steps / task</th> : <th scope="col">Our runs</th>}
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.name}</th>
                    {cursor && <td>{row.effort ?? '–'}</td>}
                    <td>{row.vendor}</td>
                    <td>{row.open_weight === 1 ? 'Open' : row.open_weight === 0 ? 'Available' : 'Unknown'}</td>
                    <td>{row.low === row.high ? row.score.toFixed(1) : `${row.low.toFixed(1)}–${row.high.toFixed(1)}`}</td>
                    {cursor ? <td>{row.cost_per_task == null ? '–' : `$${row.cost_per_task.toFixed(2)}`}</td> : <td>{row.label}</td>}
                    {cursor ? <td>{row.tokens == null ? '–' : row.tokens.toLocaleString('en-GB')}</td> : <td>{row.output_usd == null ? '–' : `$${row.output_usd.toFixed(2)}`}</td>}
                    {cursor ? <td>{row.steps ?? '–'}</td> : <td>{row.ours ? `${row.ours.passed} of ${row.ours.runs}` : 'Not run yet'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {shown.length === 0 && <p className="about">No result matches these filters. If CursorBench is empty, collect it with <code>docker compose exec api node src/collect.ts cursorbench</code>.</p>}
    </div>
  )
}
