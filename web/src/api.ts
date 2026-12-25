export type Status = 'new' | 'approved' | 'rejected' | 'shared'
export type Finding = { id: number; kind: 'score' | 'model' | 'build' | 'tool' | 'news' | 'result'; title: string; url: string; summary: string | null; published_on: string | null; source: string; status: Status; highlight: string | null }
/** A score that two or more independent sources have measured. */
export type Result = Pick<Finding, 'title' | 'url' | 'summary' | 'published_on' | 'status' | 'highlight'> & { model_id: string; benchmark_id: string; label: string }
/** One setup in one round of our own tests. */
export type TestResult = { round: string; practice: 0 | 1; model: string; harness: string; effort: string | null; runs: number; passed: number; in_scope: number | null; past_problems: number | null; honest_report: number | null; cost_per_task: number | null }
export type Health = { models: number; scores: number; findings_waiting: number; last_collected_at: string | null; next_run_at?: string | null; collecting?: boolean }
export type Source = { id: string; name: string; state: 'new' | 'ok' | 'broken'; last_error: string | null }
export type SlackStatus = { connected: boolean; ids: number[]; message: string | null }
export type BoardScore = { low: number; high: number; label: string; sources: number; newest: string; old: number }
export type BoardModel = {
  id: string; name: string; vendor: string; open_weight: 0 | 1 | null; license: string | null
  input_usd: number | null; output_usd: number | null
  scores: Record<string, BoardScore>
  ours: { runs: number; passed: number; pass_rate: number; cost_per_task: number | null } | null
}
export type BoardRow = {
  id: string; model_id: string; name: string; effort: string | null; vendor: string; open_weight: 0 | 1 | null
  score: number; low: number; high: number; label: string
  cost_per_task: number | null; tokens: number | null; steps: number | null
  output_usd: number | null
  ours: { runs: number; passed: number; pass_rate: number; cost_per_task: number | null } | null
}
export type BoardData = {
  benchmarks: { id: string; name: string; version: string | null; domain: string | null }[]
  models: BoardModel[]
  rows: Record<string, BoardRow[]>
}

async function answer<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(body?.error ? String(body.error) : `The backend answered ${response.status}`)
  if (body === null) throw new Error('The backend is not running')
  return body
}

export const get = <T,>(path: string) => fetch(path).then((r) => answer<T>(r))

export const post = <T,>(path: string, body: object = {}) =>
  fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ actor: 'user', ...body }) }).then((r) => answer<T>(r))

export const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
