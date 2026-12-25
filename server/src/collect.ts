import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { dataDir, openDb, type Radar } from './db.ts'
import { byHand, type ScoreIn, type Source, sources } from './sources.ts'

const slug = (name: string) => name.toLowerCase().replace(/([a-z]{2,})[\s-]?(\d)/g, '$1-$2').replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '')

/** "Claude Opus 5.6" and "Opus 5.6" are the same model, so both become "opus-5.6". */
export const modelKey = (name: string) => slug(name.replace(/^(claude|amazon)\s+/i, ''))

/** Save one source's data. Everything goes in together, or nothing does. */
export function save({ raw }: Radar, source: Source, body: Uint8Array, now: string, dir: string) {
  const today = now.slice(0, 10)
  const daysBefore = (n: number) => new Date(Date.parse(now) - n * 86_400_000).toISOString().slice(0, 10)
  const log = raw.prepare('INSERT INTO events (at, actor, action, target, reason) VALUES (?, ?, ?, ?, ?)')
  raw.prepare(`INSERT INTO sources (id, name, kind, url, read_by, terms) VALUES (@id, @name, @kind, @url, @read_by, @terms)
    ON CONFLICT (id) DO UPDATE SET name = @name, kind = @kind, url = @url, read_by = @read_by, terms = @terms`)
    .run({ id: source.id, name: source.name, kind: source.kind, url: source.url, read_by: source.read_by, terms: source.terms })

  const work = raw.transaction(() => {
    const before = raw.prepare('SELECT item_count FROM snapshots WHERE source_id = ? ORDER BY id DESC').get(source.id) as { item_count: number } | undefined
    // The first time, a short look back keeps the list small. Later, a longer one covers days when the computer was off.
    const parsed = source.parse(body, daysBefore(before ? 14 : 3))
    if (parsed.total === 0 || (before && parsed.total < before.item_count / 2)) {
      throw new Error(`only ${parsed.total} items, last time ${before?.item_count ?? 'none'}`)
    }

    const sha256 = createHash('sha256').update(body).digest('hex')
    const added = { scores: 0, findings: 0, prices: 0 }
    let snapshot = raw.prepare('SELECT id FROM snapshots WHERE source_id = ? AND sha256 = ?').get(source.id, sha256) as { id: number | bigint } | undefined
    if (!snapshot) {
      const file = join('raw', source.id, `${now.replaceAll(':', '')}-${sha256.slice(0, 8)}.gz`)
      mkdirSync(dirname(join(dir, file)), { recursive: true })
      writeFileSync(join(dir, file), gzipSync(body))
      snapshot = { id: raw.prepare('INSERT INTO snapshots (source_id, fetched_at, sha256, file, item_count) VALUES (?, ?, ?, ?, ?)').run(source.id, now, sha256, file, parsed.total).lastInsertRowid }
    }

    const nameNow = raw.prepare('SELECT model_id, build FROM model_names WHERE source_id = ? AND name = ? AND to_date IS NULL')
    const addName = raw.prepare('INSERT INTO model_names (source_id, name, model_id, build, from_date) VALUES (?, ?, ?, ?, ?)')
    const addFinding = raw.prepare('INSERT INTO findings (snapshot_id, kind, title, url, summary, payload, published_on) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING')

    const liveScore = raw.prepare(`SELECT id, value, margin, cost_usd, tokens, steps FROM scores WHERE source_id = ? AND model_id = ? AND benchmark_id = ? AND harness_id IS ? AND effort IS ? ORDER BY id DESC`)
    const seen = new Set<string>()
    const changed = new Map<string, { score: ScoreIn; model: string; was?: number }>()
    for (const s of parsed.scores ?? []) {
      let model = (nameNow.get(source.id, s.model) as { model_id: string } | undefined)?.model_id
      if (!model) {
        model = modelKey(s.model)
        raw.prepare('INSERT INTO models (id, name) VALUES (?, ?) ON CONFLICT DO NOTHING').run(model, s.model)
        addName.run(source.id, s.model, model, null, today)
      }
      const harness = s.harness && slug(s.harness)
      // Some files list one result twice with different rounding. Keep the first, or the score would flip every week.
      const key = JSON.stringify([model, s.benchmark.id, harness, s.effort])
      if (seen.has(key)) continue
      seen.add(key)
      if (harness) raw.prepare('INSERT INTO harnesses (id, name) VALUES (?, ?) ON CONFLICT DO NOTHING').run(harness, s.harness)
      raw.prepare('INSERT INTO benchmarks (id, name, version, domain) VALUES (@id, @name, @version, @domain) ON CONFLICT DO NOTHING').run(s.benchmark)
      const live = liveScore.get(source.id, model, s.benchmark.id, harness, s.effort) as { id: number; value: number; margin: number | null; cost_usd: number | null; tokens: number | null; steps: number | null } | undefined
      if (live && live.value === s.value && live.margin === s.margin && live.cost_usd === (s.cost_usd ?? null) && live.tokens === (s.tokens ?? null) && live.steps === (s.steps ?? null)) continue
      raw.prepare(`INSERT INTO scores (model_id, benchmark_id, harness_id, effort, value, margin, runs, cost_usd, tokens, steps, published_on, first_seen, source_id, snapshot_id, replaces)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(model, s.benchmark.id, harness, s.effort, s.value, s.margin, s.runs, s.cost_usd ?? null, s.tokens ?? null, s.steps ?? null, s.published_on, today, source.id, snapshot.id, live?.id ?? null)
      added.scores++
      const best = changed.get(`${model} ${s.benchmark.id}`)
      if (!best || s.value > best.score.value) changed.set(`${model} ${s.benchmark.id}`, { score: s, model, was: live?.value })
    }

    // The first time, every score is new, so only later changes are worth telling you about.
    if (before) {
      for (const { score: s, model, was } of changed.values()) {
        const where = `${s.benchmark.name}${s.benchmark.version ? ` ${s.benchmark.version}` : ''}`
        const title = was === undefined ? `${s.model} scored ${s.value} on ${where}` : `${s.model} went from ${was} to ${s.value} on ${where}`
        const check = raw.prepare('SELECT label, low, high FROM score_labels WHERE model_id = ? AND benchmark_id = ?').get(model, s.benchmark.id) as { label: string; low: number; high: number }
        const range = check.low === check.high ? '' : `, from ${check.low} to ${check.high}`
        const summary = [`${check.label}${range}`, s.harness && `Run in ${s.harness}`, s.effort && `${s.effort} effort`].filter(Boolean).join('. ')
        added.findings += addFinding.run(snapshot.id, 'score', title, source.url, summary, JSON.stringify({ model }), s.published_on ?? today).changes
      }
    }

    for (const f of parsed.findings ?? []) {
      added.findings += addFinding.run(snapshot.id, f.kind, f.title, f.url, f.summary || null, JSON.stringify(f.payload ?? null), f.published_on).changes
    }

    for (const o of parsed.offers ?? []) {
      const model = modelKey(o.label)
      if (!raw.prepare('SELECT 1 FROM models WHERE id = ?').get(model)) continue
      const known = nameNow.get(source.id, o.name) as { build: string } | undefined
      if (known?.build !== o.build) {
        if (known) {
          raw.prepare('UPDATE model_names SET to_date = ? WHERE source_id = ? AND name = ? AND to_date IS NULL').run(today, source.id, o.name)
          added.findings += addFinding.run(snapshot.id, 'build', `${o.name} now means ${o.build}`, `https://openrouter.ai/${o.name}`, `Before, it meant ${known.build}. Old scores may no longer apply.`, JSON.stringify({ was: known.build, now: o.build }), today).changes
        }
        raw.prepare('INSERT INTO model_names (source_id, name, model_id, build, from_date) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET build = excluded.build, to_date = NULL').run(source.id, o.name, model, o.build, today)
      }
      const price = raw.prepare('SELECT input_usd, output_usd FROM prices WHERE model_id = ? AND host = ? ORDER BY id DESC').get(model, source.id) as { input_usd: number; output_usd: number } | undefined
      if (price?.input_usd === o.input_usd && price.output_usd === o.output_usd) continue
      raw.prepare('INSERT INTO prices (model_id, host, input_usd, output_usd, valid_from, snapshot_id) VALUES (?, ?, ?, ?, ?, ?)').run(model, source.id, o.input_usd, o.output_usd, today, snapshot.id)
      added.prices++
    }

    raw.prepare("UPDATE sources SET state = 'ok', last_ok_at = ?, last_error = NULL WHERE id = ?").run(now, source.id)
    log.run(now, 'job:collect', 'collected', `sources/${source.id}`, `${added.scores} scores, ${added.findings} findings, ${added.prices} prices added`)
    return added
  })

  try {
    return { ok: true as const, ...work.immediate() }
  } catch (error) {
    return { ok: false as const, error: markBroken({ raw }, source.id, error, now) }
  }
}

/** Old data stays as it is. We only note that the source needs attention. */
function markBroken({ raw }: Pick<Radar, 'raw'>, id: string, error: unknown, now: string) {
  const reason = error instanceof Error ? error.message : String(error)
  raw.prepare("UPDATE sources SET state = 'broken', last_error = ? WHERE id = ?").run(reason, id)
  raw.prepare('INSERT INTO events (at, actor, action, target, reason) VALUES (?, ?, ?, ?, ?)').run(now, 'job:collect', 'failed', `sources/${id}`, reason)
  return reason
}

async function read(source: Source): Promise<Uint8Array> {
  const response = await fetch(source.url, { headers: { 'user-agent': 'ai-radar/0.1' }, signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`the site answered ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}

/** Read all sources at the same time, then save them one by one in the listed order. */
export async function collectAll(radar: Radar, chosen: Source[], dir: string, actor: string) {
  const now = new Date().toISOString()
  radar.raw.prepare('INSERT INTO events (at, actor, action, target) VALUES (?, ?, ?, ?)').run(now, actor, 'started collecting', `${chosen.length} sources`)
  const bodies = await Promise.allSettled(chosen.map(read))
  return chosen.map((source, i) => {
    const body = bodies[i]
    const result = body.status === 'fulfilled'
      ? save(radar, source, body.value, now, dir)
      : save(radar, { ...source, parse: () => { throw body.reason } }, new Uint8Array(), now, dir)
    return { id: source.id, name: source.name, ...result }
  })
}

if (import.meta.main) {
  const names = process.argv.slice(2)
  const chosen = names.length ? [...sources, ...byHand].filter((s) => names.includes(s.id)) : sources
  if (chosen.length < names.length) {
    console.error(`Unknown source. Choose from: ${[...sources, ...byHand].map((s) => s.id).join(', ')}`)
    process.exit(1)
  }
  mkdirSync(dataDir, { recursive: true })
  const radar = openDb(join(dataDir, 'radar.db'))
  const results = await collectAll(radar, chosen, dataDir, 'command line')
  for (const r of results) {
    console.log(r.id.padEnd(24), r.ok ? `ok      ${r.scores} scores, ${r.findings} findings, ${r.prices} prices added` : `BROKEN  ${r.error}`)
  }
  radar.raw.close()
  process.exitCode = results.every((r) => r.ok) ? 0 : 1
}
