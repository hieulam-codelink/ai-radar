import type { Radar } from './db.ts'

type Weights = 0 | 1 | null
type Kind = { vendor: string; open_weight: Weights }

/** Used when the catalogue has a name and no vendor yet. */
const kinds: [RegExp, string, Weights][] = [
  [/\b(gpt|openai)\b/i, 'OpenAI', 0],
  [/\b(claude|opus|sonnet|haiku|fable)\b/i, 'Anthropic', 0],
  [/\bgemini\b/i, 'Google', 0],
  [/\bgrok\b/i, 'xAI', 0],
  [/\bdeepseek\b/i, 'DeepSeek', 1],
  [/\bkimi\b/i, 'Moonshot AI', 1],
  [/\bglm\b/i, 'Z.ai', 1],
  [/\bqwen/i, 'Alibaba', 1],
  [/\bminimax\b/i, 'MiniMax', 1],
  [/\bmimo\b/i, 'Xiaomi', 1],
  [/\bmistral\b/i, 'Mistral AI', 1],
  [/muse spark open/i, 'Meta', 1],
  [/\bmuse\b/i, 'Meta', 0],
  [/\bergo\b/i, 'Amazon', 1],
  [/\bnemotron\b/i, 'NVIDIA', 1],
  [/\bhy-?4\b/i, 'Tencent', null],
  [/\b(composer|swe-)/i, 'Cursor', 0],
  [/\binkling\b/i, 'Thinking Machines', null],
  [/\bmercury\b/i, 'Inception', null],
  [/\bstep\b/i, 'StepFun', null],
  [/\bbeam\b/i, 'Reflection', null],
  [/\bember-1\b/i, 'Fireworks', null],
]

export function classify(name: string, vendor?: string | null, open_weight?: boolean | number | null): Kind {
  const found = kinds.find(([pattern]) => pattern.test(name))
  return {
    vendor: vendor || found?.[1] || 'Unknown',
    open_weight: open_weight == null ? (found?.[2] ?? null) : open_weight ? 1 : 0,
  }
}

type ModelRow = { id: string; name: string; vendor: string | null; open_weight: number | null; license: string | null }
type LabelRow = { model_id: string; benchmark_id: string; independent_sources: number; low: number; high: number; label: string; newest: string; old: number }
type PriceRow = { model_id: string; input_usd: number; output_usd: number }
type RunRow = { model_id: string; runs: number; passed: number; cost_per_task: number | null }
type LiveScore = { model_id: string; name: string; benchmark_id: string; effort: string | null; value: number; cost_usd: number | null; tokens: number | null; steps: number | null }

export function board({ raw }: Pick<Radar, 'raw'>) {
  const models = raw.prepare('SELECT id, name, vendor, open_weight, license FROM models ORDER BY name').all() as ModelRow[]
  const labels = raw.prepare('SELECT model_id, benchmark_id, independent_sources, low, high, label, newest, old FROM score_labels').all() as LabelRow[]
  const prices = raw.prepare(`SELECT p.model_id, p.input_usd, p.output_usd FROM prices p
    JOIN (SELECT model_id, max(id) AS id FROM prices GROUP BY model_id) latest ON latest.id = p.id`).all() as PriceRow[]
  const runs = raw.prepare(`SELECT r.model_asked AS model_id, count(*) AS runs, sum(r.passed) AS passed, avg(r.cost_usd) AS cost_per_task
    FROM runs r JOIN tasks t ON t.id = r.task_id WHERE t.repo != 'runner/library' GROUP BY r.model_asked`).all() as RunRow[]
  const benchmarks = raw.prepare(`SELECT id, name, version, domain FROM benchmarks
    ORDER BY CASE id WHEN 'cursorbench-4.1' THEN 0 WHEN 'terminal-bench-4.1' THEN 1 ELSE 2 END, name, version`).all() as { id: string; name: string; version: string | null; domain: string | null }[]
  const live = raw.prepare(`SELECT s.model_id, m.name, s.benchmark_id, s.effort, s.value, s.cost_usd, s.tokens, s.steps
    FROM scores s JOIN models m ON m.id = s.model_id
    WHERE s.copy_of IS NULL AND s.id NOT IN (SELECT replaces FROM scores WHERE replaces IS NOT NULL)
    ORDER BY s.id DESC`).all() as LiveScore[]

  const scoresOf = new Map<string, LabelRow[]>()
  for (const row of labels) scoresOf.set(row.model_id, [...(scoresOf.get(row.model_id) ?? []), row])
  const priceOf = new Map(prices.map((p) => [p.model_id, p]))
  const runOf = new Map(runs.map((r) => [r.model_id, r]))
  const modelOf = new Map(models.map((model) => {
    const kind = classify(model.name, model.vendor, model.open_weight)
    const price = priceOf.get(model.id)
    const ours = runOf.get(model.id)
    return [model.id, {
      id: model.id,
      name: model.name,
      vendor: kind.vendor,
      open_weight: kind.open_weight,
      license: model.license,
      input_usd: price?.input_usd ?? null,
      output_usd: price?.output_usd ?? null,
      scores: Object.fromEntries((scoresOf.get(model.id) ?? []).map((s) => [s.benchmark_id, {
        low: s.low, high: s.high, label: s.label, sources: s.independent_sources, newest: s.newest, old: s.old,
      }])),
      ours: ours ? { runs: ours.runs, passed: ours.passed, pass_rate: ours.runs ? (ours.passed / ours.runs) * 100 : 0, cost_per_task: ours.cost_per_task } : null,
    }]
  }))

  const seen = new Set<string>()
  const rows: Record<string, object[]> = Object.fromEntries(benchmarks.map((b) => [b.id, []]))
  for (const score of live) {
    if (score.benchmark_id !== 'cursorbench-4.1' || !rows[score.benchmark_id]) continue
    const key = `${score.benchmark_id}|${score.model_id}|${score.effort ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    const model = modelOf.get(score.model_id)
    if (!model) continue
    rows[score.benchmark_id].push({
      id: key,
      model_id: score.model_id,
      name: model.name,
      effort: score.effort,
      vendor: model.vendor,
      open_weight: model.open_weight,
      score: score.value,
      low: score.value,
      high: score.value,
      label: 'Single source',
      cost_per_task: score.cost_usd,
      tokens: score.tokens,
      steps: score.steps,
      output_usd: model.output_usd,
      ours: model.ours,
    })
  }
  for (const model of modelOf.values()) {
    for (const [benchmark_id, label] of Object.entries(model.scores)) {
      if (benchmark_id === 'cursorbench-4.1' || !rows[benchmark_id]) continue
      rows[benchmark_id].push({
        id: `${benchmark_id}|${model.id}|`,
        model_id: model.id,
        name: model.name,
        effort: null,
        vendor: model.vendor,
        open_weight: model.open_weight,
        score: label.high,
        low: label.low,
        high: label.high,
        label: label.label,
        cost_per_task: null,
        tokens: null,
        steps: null,
        output_usd: model.output_usd,
        ours: model.ours,
      })
    }
  }

  return { benchmarks, models: [...modelOf.values()], rows }
}
