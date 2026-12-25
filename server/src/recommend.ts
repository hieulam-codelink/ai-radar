import { board } from './board.ts'
import type { Radar } from './db.ts'

export type Domain = 'coding' | 'terminal' | 'security' | 'medical' | 'other'
export type Allow = 'all' | 'open' | 'available' | 'openai-or-open'
export type Tier = 'any' | 'flagship' | 'other'
export type Goal = 'value' | 'budget' | 'capability'

export type Ask = {
  domain: Domain
  providers: string[]
  allow: Allow
  tier: Tier
  goal: Goal
  models: string[]
}

type Ours = { runs: number; passed: number; pass_rate: number; cost_per_task: number | null } | null
type Row = {
  id: string
  model_id: string
  name: string
  effort: string | null
  vendor: string
  open_weight: 0 | 1 | null
  score: number
  cost_per_task: number | null
  output_usd: number | null
  ours: Ours
}

export type Choice = Row & {
  title: string
  flagship: boolean
  public_score: number
  our_score: number | null
  combined: number
  cost: number | null
  reason: string
}

export type LeftOut = { title: string; reason: string }

const domains: Record<Domain, { benchmark: string; note: string }> = {
  coding: { benchmark: 'cursorbench-4.1', note: 'Coding uses CursorBench 4.1.' },
  terminal: { benchmark: 'terminal-bench-4.1', note: 'Terminal work uses Terminal-Bench 4.1.' },
  security: { benchmark: 'cursorbench-4.1', note: 'No saved provider rule for security yet. Choose the providers this client allows.' },
  medical: { benchmark: 'cursorbench-4.1', note: 'No saved provider rule for medical yet. Choose the providers this client allows.' },
  other: { benchmark: 'cursorbench-4.1', note: 'No saved provider rule for this domain yet. Choose the providers this client allows.' },
}

const flagshipName = /\b(astra|neon|opus 5\.6|fable 5\.2|grok 4\.7|muse spark|kimi k3\.1 pro)\b/i
export const flagshipRule = 'Flagship here means Astra, Neon, Opus 5.6, Fable 5.2, Grok 4.7, Muse Spark, or Kimi K3.1 Pro.'

export const titleOf = (row: { name: string; effort: string | null }) => `${row.name}${row.effort ? ` ${row.effort}` : ''}`
export const isFlagship = (name: string) => flagshipName.test(name)

const key = (text: string) => text.toLowerCase().replace(/[^a-z0-9.]+/g, ' ').trim()
const costOf = (row: Row) => row.ours?.cost_per_task ?? row.cost_per_task ?? row.output_usd
const combinedOf = (row: Row) => (row.ours ? 0.8 * row.score + 0.2 * row.ours.pass_rate : row.score)

function allowed(row: Row, ask: Ask) {
  if (ask.providers.length && !ask.providers.includes(row.vendor)) return `Provider is ${row.vendor}`
  if (ask.allow === 'open' && row.open_weight !== 1) return 'Not open-weight'
  if (ask.allow === 'available' && row.open_weight !== 0) return 'Not an available model'
  if (ask.allow === 'openai-or-open' && row.vendor !== 'OpenAI' && row.open_weight !== 1) return 'Neither OpenAI nor open-weight'
  if (ask.tier === 'flagship' && !isFlagship(row.name)) return 'Not a flagship model'
  if (ask.tier === 'other' && isFlagship(row.name)) return 'Flagship model'
  return null
}

function matches(row: Row, query: string) {
  const q = key(query)
  const title = key(titleOf(row))
  const name = key(row.name)
  return Boolean(q) && (title === q || name === q || title.includes(q) || q.includes(name))
}

function byScore(a: Row, b: Row) {
  return combinedOf(b) - combinedOf(a) || (costOf(a) ?? Number.POSITIVE_INFINITY) - (costOf(b) ?? Number.POSITIVE_INFINITY) || titleOf(a).localeCompare(titleOf(b))
}

function arrowLength(row: Row, rows: Row[]) {
  const scores = rows.map(combinedOf)
  const costs = rows.map((item) => costOf(item)).filter((cost): cost is number => cost != null)
  const minScore = Math.min(...scores)
  const maxScore = Math.max(...scores)
  const minCost = costs.length ? Math.min(...costs) : 0
  const maxCost = costs.length ? Math.max(...costs) : 0
  const scorePart = (combinedOf(row) - minScore) / (maxScore - minScore || 1)
  const cost = costOf(row)
  const costPart = cost == null ? 0 : (maxCost - cost) / (maxCost - minCost || 1)
  return Math.hypot(scorePart, costPart)
}

function byGoal(goal: Goal, rows: Row[]) {
  if (goal === 'capability') return byScore
  if (goal === 'budget') {
    const top = Math.max(...rows.map(combinedOf), 0)
    return (a: Row, b: Row) => {
      const aOk = top - combinedOf(a) <= 15
      const bOk = top - combinedOf(b) <= 15
      if (aOk !== bOk) return aOk ? -1 : 1
      return (costOf(a) ?? Number.POSITIVE_INFINITY) - (costOf(b) ?? Number.POSITIVE_INFINITY) || combinedOf(b) - combinedOf(a) || titleOf(a).localeCompare(titleOf(b))
    }
  }
  return (a: Row, b: Row) => arrowLength(b, rows) - arrowLength(a, rows) || byScore(a, b)
}

function bestOf(rows: Row[], goal: Goal = 'capability') {
  return [...rows].sort(byGoal(goal, rows))[0] ?? null
}

const goalNote: Record<Goal, string> = {
  value: 'All-around value picks the longest arrow: higher score and lower cost together.',
  budget: 'Budget first picks the cheapest model within 15 points of the top score.',
  capability: 'Maximum capability picks the highest score. A cheaper model within 5 points is shown as a close option.',
}

const goalReason: Record<Goal, string> = {
  value: 'Longest arrow among the models that meet the constraints: score and cost together.',
  budget: 'Cheapest model within 15 points of the top score.',
  capability: 'Highest score among the models that meet the constraints.',
}

function closeCheaper(rows: Row[], best: Row | null) {
  if (!best) return null
  const cheaper = rows.filter((row) => row.id !== best.id && combinedOf(best) - combinedOf(row) < 5 && (costOf(row) ?? Number.POSITIVE_INFINITY) < (costOf(best) ?? Number.POSITIVE_INFINITY))
  return [...cheaper].sort((a, b) => (costOf(a) ?? Number.POSITIVE_INFINITY) - (costOf(b) ?? Number.POSITIVE_INFINITY) || combinedOf(b) - combinedOf(a))[0] ?? null
}

function asPick(row: Row, reason: string): Choice {
  return {
    ...row,
    title: titleOf(row),
    flagship: isFlagship(row.name),
    public_score: row.score,
    our_score: row.ours ? row.ours.pass_rate : null,
    combined: combinedOf(row),
    cost: costOf(row),
    reason,
  }
}

export function recommend({ raw }: Pick<Radar, 'raw'>, ask: Ask) {
  const data = board({ raw })
  const domain = domains[ask.domain]
  const rows = (data.rows[domain.benchmark] ?? []) as Row[]
  const left_out: LeftOut[] = []
  const kept: Row[] = []

  for (const row of rows) {
    const reason = allowed(row, ask)
    if (reason) left_out.push({ title: titleOf(row), reason })
    else kept.push(row)
  }

  const goal = ask.goal ?? 'value'
  const ranked = [...kept].sort(byGoal(goal, kept))
  const oursReady = ranked.some((row) => row.ours)
  const scoreNote = `${oursReady ? 'Score is 80% public tests and 20% our tasks.' : 'Our 20% is empty until a real-work round is saved. This ranking uses the public score.'} ${goalNote[goal]}`

  if (!ask.models.length) {
    const best = bestOf(ranked, goal)
    const cheaper = goal === 'capability' ? closeCheaper(ranked, best) : null
    return {
      domain: ask.domain,
      benchmark: domain.benchmark,
      note: `${domain.note} ${scoreNote}`,
      flagship_rule: flagshipRule,
      constraints: { ...ask, goal },
      pick: best ? asPick(best, goalReason[goal]) : null,
      close: cheaper ? asPick(cheaper, 'Within 5 points of the best score, and cheaper.') : null,
      ranked: best ? [asPick(best, 'Best choice')] : [],
      unmatched: [] as string[],
      left_out,
    }
  }

  const used = new Set<string>()
  const chosen: Choice[] = []
  const unmatched: string[] = []
  for (const query of ask.models) {
    const hits = ranked.filter((row) => matches(row, query) && !used.has(row.model_id))
    const best = bestOf(hits, goal)
    if (!best) {
      unmatched.push(query)
      continue
    }
    used.add(best.model_id)
    chosen.push(asPick(best, 'Kept from the given list, then ordered by our ranking'))
  }
  chosen.sort(byGoal(goal, chosen))
  for (const row of ranked) {
    if (!used.has(row.model_id) && ask.models.some((query) => matches(row, query))) {
      left_out.push({ title: titleOf(row), reason: 'Same model, lower ranked effort' })
    }
  }

  return {
    domain: ask.domain,
    benchmark: domain.benchmark,
    note: `${domain.note} ${scoreNote}`,
    flagship_rule: flagshipRule,
      constraints: { ...ask, goal },
      pick: chosen[0] ?? null,
    close: null,
    ranked: chosen,
    unmatched,
    left_out,
  }
}
