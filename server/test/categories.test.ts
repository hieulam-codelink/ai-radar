import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createApi } from '../src/api.ts'
import { save } from '../src/collect.ts'
import { openDb } from '../src/db.ts'
import { highlight } from '../src/highlights.ts'

test('highlights follow the rules', () => {
  const yes = [['model', 'Anthropic: Claude Opus 5.6'], ['model', 'Qwen/Qwen4-35B-A3B'], ['build', 'x now means y'], ['tool', 'Hermes Agent 1.1.0 released'], ['news', 'Introducing GPT\u20116.2 Cyber']]
  const no = [['model', 'Google: Gemini Helium Latest'], ['model', 'Mistral: Mistral 5 Nano'], ['tool', 'Harbor 0.31.0 released'], ['news', 'Hebbia gets the right answer in 40% fewer steps with GPT-6.3'], ['news', 'Introducing OpenAI Voyager']]
  for (const [kind, title] of yes) assert.ok(highlight({ kind, title }), title)
  for (const [kind, title] of no) assert.equal(highlight({ kind, title }), null, title)
  assert.ok(highlight({ kind: 'result', title: 'Gemini Helium: 47 to 60.6', label: 'Disputed' }))
  assert.equal(highlight({ kind: 'result', title: 'Gemini Helium: 59 to 60.6', label: 'Agreed' }), null)
})

test('checked scores need two independent sources, and go to Slack only when chosen', async () => {
  const radar = openDb(':memory:')
  const dir = mkdtempSync(join(tmpdir(), 'radar-'))
  const board = (id: string, name: string, harness: string, scores: [string, number][]) =>
    save(radar, { id, name, kind: 'independent', url: `https://${id}.example`, read_by: 'api', terms: 'test', parse: () => ({
      total: 1, scores: scores.map(([model, value]) => ({ model, benchmark: { id: 'tb', name: 'Terminal-Bench', version: '4.1', domain: 'x' }, harness, effort: null, value, margin: null, runs: null, published_on: '2026-12-20' })),
    }) }, new TextEncoder().encode(id), new Date().toISOString(), dir)
  board('board', 'Official board', 'Claude Code', [['Gemini Helium', 60.61], ['Solo 1', 50]])
  board('vals', 'Vals AI', 'mini-swe-agent', [['Gemini Helium', 46.97]])
  const sent: string[] = []
  const api = createApi(radar, { slack: async (text) => { sent.push(text) } })
  const post = (path: string, body: object) => api.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ actor: 'user', ...body }) })
  const results = async () => await (await api.request('/api/results')).json() as { title: string; summary: string; status: string }[]
  const choice = { model_id: 'gemini-helium', benchmark_id: 'tb' }

  assert.deepEqual((await results()).map((r) => [r.title, r.summary, r.status]), [[
    'Gemini Helium: 47 to 60.6 on Terminal-Bench 4.1',
    'Disputed. 2 independent sources are 13.6 points apart: Official board 60.6 in Claude Code, Vals AI 47 in mini-swe-agent. We still need to test it ourselves.', 'new',
  ]])
  assert.equal((await post('/api/results/decision', { ...choice, status: 'rejected' })).status, 200)
  assert.equal((await results())[0].status, 'rejected')
  assert.equal((await post('/api/results/decision', { ...choice, status: 'approved' })).status, 200)
  assert.equal((await post('/api/results/decision', { model_id: 'solo-1', benchmark_id: 'tb', status: 'approved' })).status, 404, 'one source is not enough')
  const { ids } = await (await api.request('/api/slack')).json() as { ids: number[] }
  assert.equal((await post('/api/slack/send', { ids })).status, 200)
  assert.ok(sent[0].includes('Gemini Helium: 47 to 60.6'))
  assert.equal((await results())[0].status, 'shared')
  assert.equal((await post('/api/results/decision', { ...choice, status: 'approved' })).status, 409, 'the same result is not sent twice')
})
