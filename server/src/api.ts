import { Hono } from 'hono'
import { z } from 'zod'
import { board } from './board.ts'
import { recommend } from './recommend.ts'
import type { Radar } from './db.ts'
import { highlight } from './highlights.ts'
import { checkedResults } from './results.ts'
import type { Collector } from './schedule.ts'
import { MAX_ITEMS, type Slack, type SlackItem, slackMessage } from './slack.ts'

const words = z.string().trim().min(3)
const decision = z.object({ status: z.enum(['new', 'approved', 'rejected']), actor: words, reason: words.optional() })
const who = z.object({ actor: words })
const verdict = z.object({
  model_id: z.string(), harness_id: z.string().nullish(), domain: words,
  choice: z.enum(['main', 'backup', 'watch', 'no']), reason: words, decided_by: words,
})
const run = z.object({
  round: words, task_id: z.string(), model_asked: z.string(), model_answered: z.string().nullish(), host: z.string().nullish(),
  harness_id: z.string(), harness_name: z.string().trim().min(1).optional(), harness_version: z.string().nullish(), effort: z.string().nullish(), attempt: z.int().min(1), passed: z.boolean(),
  in_scope: z.boolean().nullish(), past_problems: z.boolean().nullish(), honest_report: z.boolean().nullish(),
  cost_usd: z.number().min(0).nullish(), seconds: z.number().min(0).nullish(), log_file: z.string().min(1), started_at: z.iso.datetime(), actor: words,
})
const task = z.object({ id: words, domain: words, repo: words, start_commit: words, prompt: z.string().min(1), check_command: words })
const ask = z.object({
  actor: z.string().optional(),
  domain: z.enum(['coding', 'terminal', 'security', 'medical', 'other']).default('coding'),
  providers: z.array(z.string()).default([]),
  allow: z.enum(['all', 'open', 'available', 'openai-or-open']).default('all'),
  tier: z.enum(['any', 'flagship', 'other']).default('any'),
  goal: z.enum(['value', 'budget', 'capability']).default('value'),
  models: z.array(z.string().trim().min(1)).default([]),
})
const bit = (v?: boolean | null) => (v == null ? null : v ? 1 : 0)
const status = z.enum(['new', 'approved', 'rejected', 'shared'])
const findingRows = `SELECT f.id, f.kind, f.title, f.url, f.summary, f.published_on, f.status, src.name source
  FROM findings f JOIN snapshots sn ON sn.id = f.snapshot_id JOIN sources src ON src.id = sn.source_id`

export function createApi({ raw }: Radar, { collector, slack = null }: { collector?: Collector; slack?: Slack } = {}) {
  const log = raw.prepare('INSERT INTO events (at, actor, action, target, reason) VALUES (?, ?, ?, ?, ?)')
  const now = () => new Date().toISOString()
  const app = new Hono().basePath('/api')

  // Accept only JSON, so another website open in the browser can't quietly post a form here.
  app.post('*', async (c, next) => {
    if (!c.req.header('content-type')?.startsWith('application/json')) return c.json({ error: 'Send JSON' }, 415)
    await next()
  })

  app.onError((error, c) => {
    if (error instanceof z.ZodError) return c.json({ error: error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`) }, 400)
    if (error instanceof SyntaxError) return c.json({ error: 'The JSON is not valid' }, 400)
    if ('code' in error && error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') return c.json({ error: 'Unknown model, harness or task' }, 400)
    console.error(error)
    return c.json({ error: 'Something went wrong on the server' }, 500)
  })

  app.get('/health', (c) => c.json({ ...collector?.status(), ...raw.prepare(`SELECT (SELECT count(*) FROM models) models, (SELECT count(*) FROM scores) scores,
    (SELECT count(*) FROM findings WHERE status = 'new' AND kind != 'result') findings_waiting, (SELECT count(*) FROM runs) runs, (SELECT max(last_ok_at) FROM sources) last_collected_at`).get() as object }))

  app.get('/sources', (c) => c.json(raw.prepare('SELECT * FROM sources ORDER BY id').all()))

  app.get('/findings', (c) => {
    const rows = raw.prepare(`${findingRows} WHERE f.status = ? ORDER BY f.published_on DESC, f.id DESC LIMIT 200`).all(status.parse(c.req.query('status') ?? 'new')) as { kind: string; title: string }[]
    return c.json(rows.map((f) => ({ ...f, highlight: highlight(f) })))
  })

  app.post('/findings/:id/decision', async (c) => {
    const body = decision.parse(await c.req.json())
    const id = c.req.param('id')
    const done = raw.transaction(() => {
      const row = raw.prepare("UPDATE findings SET status = ? WHERE id = ? AND status != 'shared' RETURNING id, title, status").get(body.status, id)
      if (row) log.run(now(), body.actor, body.status, `findings/${id}`, body.reason ?? null)
      return row
    })()
    return done ? c.json(done) : c.json({ error: 'Not found, or already on Slack' }, 404)
  })

  app.get('/results', (c) => c.json(checkedResults({ raw })))

  // A checked score becomes a finding once you decide about it, so it follows the same path to Slack.
  app.post('/results/decision', async (c) => {
    const { model_id, benchmark_id, ...body } = decision.extend({ model_id: z.string(), benchmark_id: z.string() }).parse(await c.req.json())
    const [result] = checkedResults({ raw }, { model_id, benchmark_id })
    if (!result) return c.json({ error: 'Not found' }, 404)
    if (result.status === 'shared') return c.json({ error: 'Already on Slack' }, 409)
    raw.transaction(() => {
      const { id } = raw.prepare(`INSERT INTO findings (snapshot_id, kind, title, url, summary, published_on, status) VALUES (@snapshot_id, 'result', @title, @url, @summary, @published_on, @choice)
        ON CONFLICT (kind, url, title) DO UPDATE SET status = excluded.status, summary = excluded.summary RETURNING id`).get({ ...result, choice: body.status }) as { id: number }
      log.run(now(), body.actor, body.status, `findings/${id}`, body.reason ?? null)
    })()
    return c.json({ title: result.title, status: body.status })
  })

  app.post('/collect', async (c) => {
    const { actor } = who.parse(await c.req.json())
    if (!collector) return c.json({ error: 'Collecting is not set up' }, 503)
    return c.json(await collector.collect(actor))
  })

  const readyForSlack = () => raw.prepare(`${findingRows} WHERE f.status = 'approved' ORDER BY f.id LIMIT ?`).all(MAX_ITEMS) as SlackItem[]

  app.get('/slack', (c) => {
    const items = readyForSlack()
    return c.json({ connected: slack !== null, ids: items.map((i) => i.id), message: items.length ? slackMessage(items) : null })
  })

  // Sends exactly the items the person saw. If the list changed in between, nothing is sent.
  let sending = false
  app.post('/slack/send', async (c) => {
    const { actor, ids } = who.extend({ ids: z.array(z.int()).min(1) }).parse(await c.req.json())
    if (!slack) return c.json({ error: 'Slack is not connected yet' }, 409)
    const items = readyForSlack()
    if (sending || items.map((i) => i.id).join() !== ids.join()) return c.json({ error: 'The list has changed. Check it and send again' }, 409)
    sending = true
    try {
      await slack(slackMessage(items))
      raw.transaction(() => {
        for (const { id } of items) {
          raw.prepare("UPDATE findings SET status = 'shared' WHERE id = ?").run(id)
          log.run(now(), actor, 'shared on Slack', `findings/${id}`, null)
        }
      })()
      return c.json({ sent: items.length })
    } catch (error) {
      console.error(error)
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      return c.json({ error: timedOut ? 'Slack did not answer in time. Check the channel before sending again' : `Not sent. ${error instanceof Error ? error.message : ''}` }, 502)
    } finally {
      sending = false
    }
  })

  app.get('/compare', (c) => c.json(raw.prepare('SELECT * FROM score_labels WHERE benchmark_id = ? ORDER BY high DESC').all(c.req.query('benchmark') ?? 'terminal-bench-4.1')))

  app.get('/board', (c) => c.json(board({ raw })))
  app.post('/recommend', async (c) => c.json(recommend({ raw }, ask.parse(await c.req.json()))))

  app.get('/models/:id/evidence', (c) => {
    const model = raw.prepare('SELECT * FROM models WHERE id = ?').get(c.req.param('id'))
    if (!model) return c.json({ error: 'Not found' }, 404)
    return c.json({
      model,
      scores: raw.prepare(`SELECT s.id, b.name benchmark, b.version, h.name harness, s.effort, s.value, s.margin, s.runs, s.tested_on, s.published_on, s.first_seen, src.name source, sn.file, s.replaces
        FROM scores s JOIN benchmarks b ON b.id = s.benchmark_id JOIN sources src ON src.id = s.source_id JOIN snapshots sn ON sn.id = s.snapshot_id LEFT JOIN harnesses h ON h.id = s.harness_id
        WHERE s.model_id = ? ORDER BY s.id DESC`).all(c.req.param('id')),
      prices: raw.prepare('SELECT host, input_usd, output_usd, valid_from FROM prices WHERE model_id = ? ORDER BY id DESC').all(c.req.param('id')),
      names: raw.prepare('SELECT source_id, name, build, from_date, to_date FROM model_names WHERE model_id = ? ORDER BY from_date').all(c.req.param('id')),
    })
  })

  // A task can't change once it is saved, or old and new results would no longer compare.
  app.post('/tasks', async (c) => {
    const body = task.parse(await c.req.json())
    raw.prepare('INSERT INTO tasks (id, domain, repo, start_commit, prompt, check_command) VALUES (@id, @domain, @repo, @start_commit, @prompt, @check_command) ON CONFLICT DO NOTHING').run(body)
    const saved = raw.prepare('SELECT id, domain, repo, start_commit, prompt, check_command FROM tasks WHERE id = ?').get(body.id) as typeof body
    const changed = (Object.keys(body) as (keyof typeof body)[]).filter((key) => body[key] !== saved[key])
    if (changed.length) return c.json({ error: `The task ${body.id} has changed (${changed.join(', ')}). Save it under a new name` }, 409)
    return c.json(saved)
  })

  // Practice tasks are made up, so they are counted apart from tasks taken from real work.
  app.get('/runs', (c) => c.json(raw.prepare(`SELECT r.round_id AS round, t.repo = 'runner/library' AS practice, m.name AS model, h.name AS harness, r.harness_version, r.effort, count(*) AS runs, sum(r.passed) AS passed,
    sum(r.in_scope) AS in_scope, sum(r.past_problems) AS past_problems, sum(r.honest_report) AS honest_report, avg(r.cost_usd) AS cost_per_task, avg(r.seconds) AS seconds
    FROM runs r JOIN models m ON m.id = r.model_asked JOIN harnesses h ON h.id = r.harness_id JOIN tasks t ON t.id = r.task_id
    GROUP BY r.round_id, practice, r.model_asked, r.harness_id, r.harness_version, r.effort ORDER BY min(r.started_at) DESC, passed DESC`).all()))

  app.post('/runs', async (c) => {
    const { round, actor, passed, harness_name, ...r } = run.parse(await c.req.json())
    if (raw.prepare('SELECT 1 FROM runs WHERE log_file = ?').get(r.log_file)) return c.json({ error: 'This run is already saved' }, 409)
    const id = raw.transaction(() => {
      raw.prepare('INSERT INTO rounds (id, started_on) VALUES (?, ?) ON CONFLICT DO NOTHING').run(round, r.started_at.slice(0, 10))
      if (harness_name) raw.prepare('INSERT INTO harnesses (id, name) VALUES (?, ?) ON CONFLICT DO NOTHING').run(r.harness_id, harness_name)
      const { lastInsertRowid } = raw.prepare(`INSERT INTO runs (round_id, task_id, model_asked, model_answered, host, harness_id, harness_version, effort, attempt, passed, in_scope, past_problems, honest_report, cost_usd, seconds, log_file, started_at)
        VALUES (@round, @task_id, @model_asked, @model_answered, @host, @harness_id, @harness_version, @effort, @attempt, @passed, @in_scope, @past_problems, @honest_report, @cost_usd, @seconds, @log_file, @started_at)`)
        .run({ model_answered: null, host: null, harness_version: null, effort: null, cost_usd: null, seconds: null, ...r, round, passed: bit(passed), in_scope: bit(r.in_scope), past_problems: bit(r.past_problems), honest_report: bit(r.honest_report) })
      log.run(now(), actor, 'saved run', `runs/${lastInsertRowid}`, null)
      return Number(lastInsertRowid)
    })()
    return c.json({ id }, 201)
  })

  app.post('/verdicts', async (c) => {
    const body = verdict.parse(await c.req.json())
    const id = raw.transaction(() => {
      const { lastInsertRowid } = raw.prepare(`INSERT INTO verdicts (model_id, harness_id, domain, choice, reason, decided_by, decided_at)
        VALUES (@model_id, @harness_id, @domain, @choice, @reason, @decided_by, @at)`).run({ harness_id: null, ...body, at: now() })
      log.run(now(), body.decided_by, `chose ${body.choice}`, `verdicts/${lastInsertRowid}`, body.reason)
      return Number(lastInsertRowid)
    })()
    return c.json({ id }, 201)
  })

  return app
}
