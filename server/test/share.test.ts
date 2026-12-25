import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mock, test } from 'node:test'
import { createApi } from '../src/api.ts'
import { save } from '../src/collect.ts'
import { openDb, type Radar } from '../src/db.ts'
import { backUp, createCollector, isDue, nextRun, readTimes } from '../src/schedule.ts'
import { createSlack, slackMessage } from '../src/slack.ts'
import { isBigRelease, parseFeed, type Parsed, type Source } from '../src/sources.ts'

const dir = mkdtempSync(join(tmpdir(), 'radar-'))
let version = 0
const source = (id: string, parsed: Parsed): Source => ({ id, name: id, kind: 'independent', url: 'https://example.com', read_by: 'api', terms: 'test', parse: () => parsed })
const collect = (radar: Radar, parsed: Parsed) => save(radar, source('board', parsed), new TextEncoder().encode(String(version++)), new Date().toISOString(), dir)
const news = (...titles: string[]): Parsed => ({ total: 1, findings: titles.map((title) => ({ kind: 'news', title, url: 'https://example.com/a', published_on: '2026-12-24' })) })
const statuses = (radar: Radar) => radar.raw.prepare('SELECT status FROM findings ORDER BY id').pluck().all()

function setUp(slack: ReturnType<typeof createSlack> = null) {
  const radar = openDb(':memory:')
  collect(radar, news('One', 'Two', 'Three'))
  const api = createApi(radar, { slack })
  const post = (path: string, body: object) => api.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ actor: 'user', ...body }) })
  return { radar, api, post }
}

test('planned times: next run, and catching up after sleep', () => {
  const times = readTimes('18:00, 08:00,13:00')
  const day = (hours: number, minutes = 0, date = 24) => new Date(2026, 11, date, hours, minutes)
  assert.deepEqual(times, ['08:00', '13:00', '18:00'])
  assert.deepEqual(nextRun(times, day(14)), day(18))
  assert.deepEqual(nextRun(times, day(19)), day(8, 0, 25))
  assert.equal(isDue(times, day(13, 1), day(17, 59)), false)
  assert.equal(isDue(times, day(13, 1), day(18, 0)), true)
  assert.equal(isDue(times, day(13, 1, 22), day(7)), true, 'missed while asleep')
  assert.equal(isDue(times, null, day(7)), true, 'never ran')
  assert.equal(isDue([], null, day(7)), false, 'no times set')
  assert.throws(() => readTimes('8am'), /wrong time/)
})

test('two requests at once share one collection', async () => {
  const radar = openDb(':memory:')
  const fetched = mock.method(globalThis, 'fetch', async () => new Response('x'))
  const collector = createCollector(radar, { times: [], dataDir: dir, from: [source('one', news('A'))] })
  await Promise.all([collector.collect('user'), collector.collect('job:schedule')])
  assert.equal(fetched.mock.callCount(), 1)
  fetched.mock.restore()
})

test('a later change on a board becomes a finding, the first reading does not', () => {
  const radar = openDb(':memory:')
  const scores = (value: number, ...more: string[]): Parsed => ({ total: 1, scores: ['Alpha 1', ...more].map((model) => ({ model, benchmark: { id: 'tb', name: 'Terminal-Bench', version: '4.1', domain: 'terminal work' }, harness: 'Claude Code', effort: 'max', value, margin: null, runs: null, published_on: '2026-12-24' })) })
  collect(radar, scores(50))
  assert.deepEqual(statuses(radar), [])
  collect(radar, scores(50, 'Beta 2'))
  collect(radar, scores(40, 'Beta 2'))
  assert.deepEqual(radar.raw.prepare('SELECT kind, title, summary FROM findings ORDER BY id').all(), [
    { kind: 'score', title: 'Beta 2 scored 50 on Terminal-Bench 4.1', summary: 'Single source. Run in Claude Code. max effort' },
    { kind: 'score', title: 'Alpha 1 went from 50 to 40 on Terminal-Bench 4.1', summary: 'Single source. Run in Claude Code. max effort' },
    { kind: 'score', title: 'Beta 2 went from 50 to 40 on Terminal-Bench 4.1', summary: 'Single source. Run in Claude Code. max effort' },
  ])
})

test('feeds: both styles are read, unsafe links are dropped', () => {
  const rss = '<rss><channel><item><title><![CDATA[A &amp; B]]></title><link>https://example.com/a</link><pubDate>Thu, 24 Dec 2026 01:00:00 GMT</pubDate><description>&lt;p&gt;Hello&amp;nbsp;there&lt;/p&gt;</description></item><item><title>Bad</title><link>javascript:alert(1)</link><pubDate>Thu, 24 Dec 2026 01:00:00 GMT</pubDate></item></channel></rss>'
  assert.deepEqual(parseFeed(rss), [{ title: 'A & B', url: 'https://example.com/a', date: '2026-12-24', summary: 'Hello there' }])
  const atom = '<feed><entry><title>v1.1.0</title><link rel="alternate" href="https://example.com/v1.1.0"/><updated>2026-12-23T01:00:00Z</updated></entry></feed>'
  assert.deepEqual(parseFeed(atom), [{ title: 'v1.1.0', url: 'https://example.com/v1.1.0', date: '2026-12-23', summary: '' }])
  assert.throws(() => parseFeed('<html></html>'), /not a news feed/)
  assert.deepEqual(['v1.1.0', '2.0.0', 'v2.1.357', 'rc.2-v1.1.0', 'canary.20261224T064601Z-v1.1.0'].map(isBigRelease), [true, true, false, false, false])
})

test('text from a feed cannot give Slack commands', () => {
  const message = slackMessage([{ id: 1, title: 'Hi <!channel>', url: 'https://example.com/?a=1&b=<x|y>', summary: '<https://bad.example|click>', source: 'Feed', published_on: null }])
  assert.ok(!message.includes('<!channel>') && !message.includes('<https://bad.example'))
  assert.equal(message.match(/<[^>]*>/g)?.length, 1, 'only our own link is active')
  assert.throws(() => createSlack('https://example.com/hook'), /hooks\.slack\.com/)
})

test('only approved items go to Slack, once', async () => {
  const sent: string[] = []
  const { radar, api, post } = setUp(async (text) => { sent.push(text) })
  await post('/api/findings/1/decision', { status: 'approved' })
  await post('/api/findings/2/decision', { status: 'rejected' })
  assert.equal(sent.length, 0, 'choosing an item sends nothing')
  const { ids, connected } = await (await api.request('/api/slack')).json() as { ids: number[]; connected: boolean }
  assert.deepEqual([ids, connected], [[1], true])
  const answers = await Promise.all([post('/api/slack/send', { ids }), post('/api/slack/send', { ids })])
  assert.deepEqual(answers.map((a) => a.status).sort(), [200, 409], 'a double click sends once')
  assert.equal(sent.length, 1)
  assert.ok(sent[0].includes('One') && !sent[0].includes('Two') && !sent[0].includes('Three'))
  assert.deepEqual(statuses(radar), ['shared', 'rejected', 'new'])
  assert.equal((await post('/api/findings/1/decision', { status: 'new' })).status, 404, 'a sent item stays sent')
})

test('nothing is sent when the list changed, Slack fails, or Slack is not connected', async () => {
  const { radar, post } = setUp(async () => { throw new Error('Slack answered 404: no_service') })
  await post('/api/findings/1/decision', { status: 'approved' })
  assert.equal((await post('/api/slack/send', { ids: [1, 2] })).status, 409)
  assert.equal((await post('/api/slack/send', { ids: [1] })).status, 502)
  assert.deepEqual(statuses(radar), ['approved', 'new', 'new'])
  assert.equal((await setUp().post('/api/slack/send', { ids: [1] })).status, 409)
})

test('the newest 14 daily backups are kept, and other files are left alone', async () => {
  const backups = mkdtempSync(join(tmpdir(), 'backups-'))
  for (let day = 1; day <= 20; day++) writeFileSync(join(backups, `radar-2026-11-${String(day).padStart(2, '0')}.db`), '')
  writeFileSync(join(backups, 'my-notes.txt'), '')
  const radar = openDb(':memory:')
  collect(radar, news('One'))
  await backUp(radar, backups, new Date(2026, 11, 24))
  const files = readdirSync(backups).sort()
  assert.equal(files.length, 15)
  assert.ok(files.includes('my-notes.txt') && files.includes('radar-2026-12-24.db') && !files.includes('radar-2026-11-07.db'))
  assert.equal(openDb(join(backups, 'radar-2026-12-24.db')).raw.prepare('SELECT count(*) FROM findings').pluck().get(), 1)
})
