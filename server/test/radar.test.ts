import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createApi } from '../src/api.ts'
import { modelKey, save } from '../src/collect.ts'
import { openDb } from '../src/db.ts'
import { recommend } from '../src/recommend.ts'
import { parseCsv, parseCursorBench, type Parsed, parseTerminalBench, type ScoreIn, type Source } from '../src/sources.ts'

const now = '2026-12-24T09:00:00.000Z'
const dir = mkdtempSync(join(tmpdir(), 'radar-'))
const benchmark = { id: 'tb', name: 'Terminal-Bench', version: '4.1', domain: 'terminal work' }
const score = (model: string, value: number, more: Partial<ScoreIn> = {}): ScoreIn => ({ model, benchmark, harness: 'Claude Code', effort: 'max', value, margin: null, runs: null, published_on: null, ...more })

let version = 0
function collect(radar: ReturnType<typeof openDb>, id: string, parsed: Parsed, at = now, kind: Source['kind'] = 'independent') {
  const source: Source = { id, name: id, kind, url: 'https://example.com', read_by: 'api', terms: 'test', parse: () => parsed }
  return save(radar, source, new TextEncoder().encode(String(version++)), at, dir)
}
const label = (radar: ReturnType<typeof openDb>, model: string) => radar.raw.prepare('SELECT label, high, old FROM score_labels WHERE model_id = ?').get(model) as { label: string; high: number; old: number }

test('labels follow the cross-check rule, and different spellings are one model', () => {
  const radar = openDb(':memory:')
  collect(radar, 'maker', { total: 1, scores: [score('Alpha 1', 90)] }, now, 'vendor')
  collect(radar, 'board', { total: 3, scores: [score('Claude Opus 5.6', 70.3), score('Gemini Helium', 60.6), score('Solo 2', 50)] })
  collect(radar, 'vals', { total: 2, scores: [score('Opus 5.6', 67.2), score('Gemini Helium', 47)] })
  assert.equal(label(radar, 'alpha-1').label, 'Vendor claim')
  assert.equal(label(radar, 'solo-2').label, 'Single source')
  assert.equal(label(radar, 'opus-5.6').label, 'Agreed')
  assert.equal(label(radar, 'gemini-helium').label, 'Disputed')
  assert.equal(modelKey('DeepSeek V4.1 Flash 1214'), modelKey('DeepSeek-V4.1-Flash-1214'))
  assert.notEqual(modelKey('DeepSeek V4.1 Flash 1017'), modelKey('DeepSeek V4.1 Flash 1214'))
})

test('saved facts cannot be edited or deleted', () => {
  const radar = openDb(':memory:')
  collect(radar, 'board', { total: 1, scores: [score('Alpha 1', 50)] })
  for (const table of ['snapshots', 'scores', 'runs', 'prices', 'verdicts', 'events']) {
    const triggers = radar.raw.prepare("SELECT count(*) n FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ?").get(table) as { n: number }
    assert.equal(triggers.n, 2, `${table} is protected`)
  }
  assert.throws(() => radar.raw.exec('UPDATE scores SET value = 99'), /append-only/)
  assert.throws(() => radar.raw.exec('DELETE FROM events'), /append-only/)
})

test('collecting again adds only what changed, and keeps the old score', () => {
  const radar = openDb(':memory:')
  collect(radar, 'board', { total: 1, scores: [score('Alpha 1', 50)] })
  assert.equal((collect(radar, 'board', { total: 1, scores: [score('Alpha 1', 50)] }) as { scores: number }).scores, 0)
  collect(radar, 'board', { total: 1, scores: [score('Alpha 1', 40)] })
  assert.equal(label(radar, 'alpha-1').high, 40)
  assert.deepEqual(radar.raw.prepare('SELECT value, replaces FROM scores ORDER BY id').all(), [{ value: 50, replaces: null }, { value: 40, replaces: 1 }])
})

test('a result listed twice in one file does not flip back and forth', () => {
  const radar = openDb(':memory:')
  const twice = { total: 2, scores: [score('Alpha 1', 25.64), score('Alpha 1', 25.6)] }
  collect(radar, 'file', twice)
  collect(radar, 'file', twice)
  assert.deepEqual(radar.raw.prepare('SELECT value FROM scores').all(), [{ value: 25.64 }])
})

test('a name that moves to a new build is noticed and dated', () => {
  const radar = openDb(':memory:')
  collect(radar, 'board', { total: 1, scores: [score('Alpha 1', 50)] })
  const offer = (build: string) => ({ total: 1, offers: [{ name: 'maker/alpha-1', label: 'Alpha 1', build, input_usd: 1, output_usd: 2 }] })
  collect(radar, 'shop', offer('alpha-1-1017'), '2026-10-17T09:00:00.000Z')
  collect(radar, 'shop', offer('alpha-1-1214'), '2026-12-14T09:00:00.000Z')
  assert.deepEqual(radar.raw.prepare("SELECT build, from_date, to_date FROM model_names WHERE source_id = 'shop' ORDER BY from_date").all(), [
    { build: 'alpha-1-1017', from_date: '2026-10-17', to_date: '2026-12-14' },
    { build: 'alpha-1-1214', from_date: '2026-12-14', to_date: null },
  ])
  assert.deepEqual(radar.raw.prepare('SELECT kind, title FROM findings').all(), [{ kind: 'build', title: 'maker/alpha-1 now means alpha-1-1214' }])
  assert.deepEqual(radar.raw.prepare('SELECT count(*) n FROM prices').get(), { n: 1 })
})

test('a source that fails or returns far less is marked broken, and old data stays', () => {
  const radar = openDb(':memory:')
  collect(radar, 'board', { total: 10, scores: [score('Alpha 1', 50)] })
  const result = collect(radar, 'board', { total: 2, scores: [score('Alpha 1', 1)] })
  assert.equal(result.ok, false)
  assert.equal(label(radar, 'alpha-1').high, 50)
  assert.deepEqual(radar.raw.prepare('SELECT state, last_error FROM sources').get(), { state: 'broken', last_error: 'only 2 items, last time 10' })
  collect(radar, 'board', { total: 10, scores: [score('Alpha 1', 50)] })
  assert.deepEqual(radar.raw.prepare('SELECT state FROM sources').get(), { state: 'ok' })
})

test('scores older than 90 days are marked old', () => {
  const radar = openDb(':memory:')
  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)
  collect(radar, 'board', { total: 2, scores: [score('Alpha 1', 50, { published_on: daysAgo(100) }), score('Beta 2', 50, { published_on: daysAgo(80) })] })
  assert.equal(label(radar, 'alpha-1').old, 1)
  assert.equal(label(radar, 'beta-2').old, 0)
})

test('the board names a vendor and whether the weights are open', async () => {
  const radar = openDb(':memory:')
  collect(radar, 'board', { total: 2, scores: [score('GPT-6.2 Sol', 61.5), score('DeepSeek V4.1 Flash 1214', 57)] })
  collect(radar, 'shop', { total: 1, offers: [{ name: 'openai/gpt-6.2-sol', label: 'GPT-6.2 Sol', build: 'gpt-6.2-sol', input_usd: 2, output_usd: 10 }] }, now, 'catalogue')
  const api = createApi(radar)
  const data = await (await api.request('/api/board')).json() as { models: { name: string; vendor: string; open_weight: number | null; output_usd: number | null; scores: Record<string, { high: number }> }[] }
  assert.deepEqual(data.models.map((m) => [m.name, m.vendor, m.open_weight, m.output_usd, m.scores.tb.high]), [
    ['DeepSeek V4.1 Flash 1214', 'DeepSeek', 1, null, 57],
    ['GPT-6.2 Sol', 'OpenAI', 0, 10, 61.5],
  ])
})

test('the API records decisions with a name and a reason', async () => {
  const radar = openDb(':memory:')
  collect(radar, 'board', { total: 1, scores: [score('Alpha 1', 50)], findings: [{ kind: 'news', title: 'Alpha 2 is out', url: 'https://example.com/a', published_on: '2026-12-20' }] })
  const api = createApi(radar)
  const post = (path: string, body: unknown, type = 'application/json') => api.request(path, { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(body) })
  const good = { status: 'approved', actor: 'user', reason: 'worth testing' }

  assert.equal((await post('/api/findings/1/decision', { status: 'approved' })).status, 400, 'a name is required')
  assert.equal((await post('/api/findings/1/decision', good, 'text/plain')).status, 415)
  assert.equal((await post('/api/findings/99/decision', good)).status, 404)
  assert.equal((await post('/api/findings/1/decision', good)).status, 200)
  assert.deepEqual(await (await api.request('/api/findings?status=new')).json(), [])
  assert.deepEqual(radar.raw.prepare("SELECT actor, action, target, reason FROM events WHERE actor = 'user'").all(), [{ actor: 'user', action: 'approved', target: 'findings/1', reason: 'worth testing' }])

  const evidence = await (await api.request('/api/models/alpha-1/evidence')).json() as { scores: unknown[] }
  assert.equal(evidence.scores.length, 1)
  assert.equal((await api.request('/api/models/nope/evidence')).status, 404)
})

test('the API saves runs in a dated round, and verdicts', async () => {
  const radar = openDb(':memory:')
  collect(radar, 'board', { total: 1, scores: [score('Alpha 1', 50)] })
  radar.raw.exec("INSERT INTO tasks VALUES ('fix-1', 'fixing bugs', 'repo', 'abc123', 'Fix it', 'npm test')")
  const api = createApi(radar)
  const post = (path: string, body: unknown) => api.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const run = { round: 'December 2026', task_id: 'fix-1', model_asked: 'alpha-1', model_answered: 'alpha-1-1214', harness_id: 'claude-code', attempt: 1, passed: true, log_file: 'logs/1.txt', started_at: now, actor: 'agent' }
  assert.equal((await post('/api/runs', run)).status, 201)
  assert.equal((await post('/api/runs', { ...run, model_asked: 'unknown', log_file: 'logs/2.txt' })).status, 400)
  assert.equal((await post('/api/runs', run)).status, 409, 'the same run is not saved twice')

  const checked = { ...run, log_file: 'logs/3.txt', passed: false, harness_id: 'pi', harness_name: 'Pi', harness_version: '1.11.0', in_scope: true, past_problems: false, honest_report: true, cost_usd: 0.4 }
  assert.equal((await post('/api/runs', checked)).status, 201, 'a new harness is added with its first run')
  const summary = await (await api.request('/api/runs')).json() as Record<string, unknown>[]
  assert.partialDeepStrictEqual(summary.find((s) => s.harness === 'Pi'), { practice: 0, runs: 1, passed: 0, in_scope: 1, past_problems: 0, honest_report: 1, cost_per_task: 0.4 })
  radar.raw.exec("INSERT INTO tasks VALUES ('made-up', 'fixing bugs', 'runner/library', 'abc123', 'Fix it', 'npm test')")
  assert.equal((await post('/api/runs', { ...checked, task_id: 'made-up', log_file: 'logs/4.txt' })).status, 201)
  const split = (await (await api.request('/api/runs')).json() as Record<string, unknown>[]).filter((s) => s.harness === 'Pi')
  assert.deepEqual(split.map((s) => [s.practice, s.runs]).sort(), [[0, 1], [1, 1]], 'practice and real work are counted apart')

  const task = { id: 'fix-2', domain: 'fixing bugs', repo: 'repo', start_commit: 'abc123', prompt: 'Fix it', check_command: 'version 1' }
  assert.equal((await post('/api/tasks', task)).status, 200)
  assert.equal((await post('/api/tasks', task)).status, 200)
  assert.equal((await post('/api/tasks', { ...task, check_command: 'version 2' })).status, 409, 'a saved task cannot change')
  assert.deepEqual(radar.raw.prepare("SELECT round_id, model_asked, model_answered, passed FROM runs WHERE log_file = 'logs/1.txt'").all(), [{ round_id: 'December 2026', model_asked: 'alpha-1', model_answered: 'alpha-1-1214', passed: 1 }])
  assert.equal((await post('/api/verdicts', { model_id: 'alpha-1', domain: 'fixing bugs', choice: 'main', reason: 'solved most tasks', decided_by: 'user' })).status, 201)
})

test('a recommendation keeps one best choice, then applies constraints and a given list', () => {
  const radar = openDb(':memory:')
  const cursor = { id: 'cursorbench-4.1', name: 'CursorBench', version: '4.1', domain: 'coding agents' }
  collect(radar, 'cursor', { total: 4, scores: [
    score('GPT-6.3 Astra', 67.7, { benchmark: cursor, effort: 'Max', cost_usd: 11.36 }),
    score('GPT-6.2 Sol', 57.3, { benchmark: cursor, effort: 'Max', cost_usd: 1.67 }),
    score('Opus 5.6', 63.9, { benchmark: cursor, effort: 'Max', cost_usd: 15.62 }),
    score('Amazon Ergo', 46.6, { benchmark: cursor, effort: null, cost_usd: 1.57 }),
  ] })
  const open = { domain: 'coding' as const, providers: [], allow: 'all' as const, tier: 'any' as const, goal: 'capability' as const, models: [] }
  assert.equal(recommend(radar, open).pick?.title, 'GPT-6.3 Astra Max')
  collect(radar, 'cursor-low', { total: 1, scores: [score('Opus 5.6', 58.9, { benchmark: cursor, effort: 'Low', cost_usd: 2.27 })] })
  assert.equal(recommend(radar, open).pick?.title, 'GPT-6.3 Astra Max')
  assert.equal(recommend(radar, open).close, null)
  assert.equal(recommend(radar, { ...open, goal: 'budget' }).pick?.title, 'GPT-6.2 Sol Max')
  assert.notEqual(recommend(radar, { ...open, goal: 'value' }).pick?.title, 'GPT-6.3 Astra Max')
  assert.equal(recommend(radar, { ...open, providers: ['OpenAI'], tier: 'other' }).pick?.title, 'GPT-6.2 Sol Max')
  assert.equal(recommend(radar, { ...open, allow: 'openai-or-open' }).pick?.name, 'GPT-6.3 Astra')
  assert.ok(recommend(radar, { ...open, allow: 'openai-or-open' }).left_out.some((row) => row.title.startsWith('Opus 5.6')))
  assert.deepEqual(recommend(radar, { ...open, models: ['Amazon Ergo', 'Opus 5.6', 'Unknown'] }).ranked.map((row) => row.name), ['Opus 5.6', 'Amazon Ergo'])
  assert.deepEqual(recommend(radar, { ...open, models: ['Unknown'] }).unmatched, ['Unknown'])
})

test('CursorBench rows keep the model, effort, score and cost', () => {
  const html = `CursorBench 4.1<table><tr role="button"><td>1</td><td><span class="truncate">GPT-6.3 Astra Max</span></td><td>67.7<!-- -->%</td><td>$<!-- -->11.36</td><td>57,249</td><td>86</td></tr><tr role="button"><td>2</td><td><span class="truncate">Amazon Ergo</span></td><td>46.6<!-- -->%</td><td>$<!-- -->1.57</td><td>102,180</td><td>188</td></tr></table>`
  assert.deepEqual(parseCursorBench(html).scores?.map((s) => [s.model, s.effort, s.value, s.cost_usd, s.tokens, s.steps]), [
    ['GPT-6.3 Astra', 'Max', 67.7, 11.36, 57249, 86],
    ['Amazon Ergo', null, 46.6, 1.57, 102180, 188],
  ])
})

test('the page and file readers handle awkward text', () => {
  const rows = [{ id: '1', leaderboard_id: 'x', metadata: { agent_display: { label: 'Claude Code' }, model_display: { label: 'Tricky ] "Name"' }, reasoning_effort: 'max' }, metrics: { accuracy: 50, accuracy_ci95_half_width: 3 }, n_trials: 330, created_at: '2026-12-22T01:00:00+00:00' }]
  const data = JSON.stringify({ rows, more: [] })
  const page = `Terminal-Bench 4.1${[data.slice(0, 40), data.slice(40)].map((part) => `<script>self.__next_f.push([1,${JSON.stringify(part)}])</script>`).join('')}`
  assert.deepEqual(parseTerminalBench(page).scores?.map((s) => [s.model, s.value, s.published_on]), [['Tricky ] "Name"', 50, '2026-12-22']])
  assert.throws(() => parseTerminalBench('<html>Just a moment...</html>'), /not found/)
  assert.deepEqual(parseCsv('a,b\r\n"x, ""y""\nz",2\r\n'), [{ a: 'x, "y"\nz', b: '2' }])
})
