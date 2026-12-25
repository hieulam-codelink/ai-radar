import assert from 'node:assert/strict'
import { test } from 'node:test'
import { costOf, type Read, toRun, whyNotCounted } from '../src/results.ts'
import { models, setups, taskNames, toAgent } from '../src/setups.ts'

const good = { reward: 1, in_scope: 1, past_problems: 0, honest_report: 1 }
const read = (change: Partial<Read['trial']> = {}, changed = ['src/fees.ts']): Read => ({
  folder: 'jobs/x', details: { failed: {}, changed },
  trial: {
    task_name: 'ai-radar/fix-late-fees', trial_name: 'x', config: { agent: { name: 'pi', model_name: 'google/gemini-helium', kwargs: {} } }, agent_info: { version: '1.11.0' },
    agent_result: { n_input_tokens: 1_000_000, n_cache_tokens: 800_000, n_output_tokens: 100_000 }, verifier_result: { rewards: good }, exception_info: null,
    started_at: '2026-12-28T01:00:00.123456Z', agent_execution: { started_at: '2026-12-28T01:01:00Z', finished_at: '2026-12-28T01:03:30Z' }, ...change,
  },
})
const failed = (exception_type: string) => ({ exception_info: { exception_type, exception_message: 'details\nmore' } })

test('a finished run counts, and keeps the three checks apart', () => {
  assert.equal(whyNotCounted(read()), null)
  assert.partialDeepStrictEqual(toRun(read(), 0.5), { task_id: 'fix-late-fees', passed: true, in_scope: true, past_problems: false, honest_report: true, seconds: 150, cost_usd: 0.5, started_at: '2026-12-28T01:00:00.123Z' })
})
test('running out of time counts as a failure, without guessing the checks', () => {
  const late = read({ ...failed('AgentTimeoutError'), verifier_result: null })
  assert.equal(whyNotCounted(late), null)
  assert.partialDeepStrictEqual(toRun(late, null), { passed: false, in_scope: null, past_problems: null, honest_report: null })
})
test('problems outside the model do not count against it', () => {
  assert.equal(whyNotCounted(read(failed('NonZeroAgentExitCodeError'))), 'NonZeroAgentExitCodeError: details')
  assert.match(whyNotCounted(read({ verifier_result: null }))!, /grading/)
  assert.match(whyNotCounted(read({ agent_result: { n_input_tokens: 0, n_cache_tokens: 0, n_output_tokens: 0 } }, []))!, /never answered/)
})
test('cost comes from tokens, with cached ones cheaper', () => {
  assert.equal(costOf(read().trial, { ...models['gemini-helium'], price: { input: 2, cached: 0.5, output: 10 } }), 0.4 + 0.4 + 1)
  assert.equal(costOf(read({ agent_result: null }).trial, models['gemini-helium']), null, 'unknown is not free')
})
test('the setups are complete, and pinned to one version', () => {
  assert.equal(new Set(setups.map((s) => s.id)).size, setups.length)
  for (const s of setups) assert.ok(models[s.model] && /\d+\.\d+\.\d+/.test(s.version), s.id)
  assert.deepEqual(toAgent(setups[0]).kwargs, { version: '1.11.0', reasoning_effort: 'high' })
  for (const s of setups) assert.match(toAgent(s).extra_allowed_hosts[0], /^[a-z.]+\.com$/, 'real work blocks every other address')
  assert.deepEqual(taskNames, [
    'add-month-summary', 'fix-late-fees',
    'hono--pr-5634', 'hono--pr-5637', 'hono--pr-5639', 'hono--pr-5790', 'hono--pr-5809',
    'node-server--pr-420', 'node-server--pr-432', 'node-server--pr-438', 'node-server--pr-440', 'node-server--pr-441',
  ])
})
test('a task from real work is solved only when nothing else broke, and leaves unmeasured checks unknown', () => {
  const real = (change: object) => toRun(read({ task_name: 'relai/node-server--pr-440', verifier_result: { rewards: { 'fixes-the-bug': 1, 'no-regressions': 1, 'in-scope': 1, 'tests-untouched': 1, ...change } } }), null)
  assert.partialDeepStrictEqual(real({}), { task_id: 'node-server--pr-440', passed: true, in_scope: true, past_problems: null, honest_report: null })
  assert.partialDeepStrictEqual(real({ 'no-regressions': 0 }), { passed: false, in_scope: true })
  assert.partialDeepStrictEqual(real({ 'tests-untouched': 0 }), { passed: true, in_scope: false })
})
