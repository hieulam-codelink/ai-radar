import type { Radar } from './db.ts'
import { highlight } from './highlights.ts'

type Label = { model_id: string; model: string; benchmark_id: string; benchmark: string; low: number; high: number; label: string; newest: string; old: number }
type Best = { value: number; harness: string | null; source: string; url: string; snapshot_id: number }

const round = (n: number) => Math.round(n * 10) / 10

/** Scores that at least two independent sources have measured, written as sentences a person can check. */
export function checkedResults({ raw }: Pick<Radar, 'raw'>, only?: { model_id: string; benchmark_id: string }) {
  const labels = raw.prepare(`SELECT l.*, b.name || coalesce(' ' || b.version, '') AS benchmark FROM score_labels l JOIN benchmarks b ON b.id = l.benchmark_id
    WHERE l.independent_sources > 1 AND (@model_id IS NULL OR (l.model_id = @model_id AND l.benchmark_id = @benchmark_id)) ORDER BY l.high DESC`)
    .all(only ?? { model_id: null, benchmark_id: null }) as Label[]
  // SQLite takes the other columns from the row that has the highest value.
  const best = raw.prepare(`SELECT max(s.value) AS value, h.name AS harness, src.name AS source, src.url, s.snapshot_id
    FROM scores s JOIN sources src ON src.id = s.source_id LEFT JOIN harnesses h ON h.id = s.harness_id
    WHERE s.model_id = ? AND s.benchmark_id = ? AND src.kind = 'independent' AND s.copy_of IS NULL AND s.id NOT IN (SELECT replaces FROM scores WHERE replaces IS NOT NULL)
    GROUP BY s.source_id ORDER BY value DESC`)
  const decided = raw.prepare("SELECT status FROM findings WHERE kind = 'result' AND title = ? ORDER BY id DESC").pluck()

  return labels.map((l) => {
    const sources = best.all(l.model_id, l.benchmark_id) as Best[]
    const title = `${l.model}: ${round(l.low)} to ${round(l.high)} on ${l.benchmark}`
    const details = sources.map((s) => `${s.source} ${round(s.value)}${s.harness ? ` in ${s.harness}` : ''}`).join(', ')
    const summary = `${l.label}${l.old ? ', but old' : ''}. ${sources.length} independent sources are ${round(l.high - l.low)} points apart: ${details}.${l.label === 'Disputed' ? ' We still need to test it ourselves.' : ''}`
    return {
      model_id: l.model_id, benchmark_id: l.benchmark_id, label: l.label, title, summary, url: sources[0].url, published_on: l.newest,
      snapshot_id: sources[0].snapshot_id, status: (decided.get(title) as string | undefined) ?? 'new', highlight: highlight({ kind: 'result', title, label: l.label }),
    }
  })
}
