import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Model } from './setups.ts'

export const checks = ['in_scope', 'past_problems', 'honest_report'] as const
type Grade = Record<'reward' | (typeof checks)[number], number>
/** What agent-eval-loop's grading writes for a task from real work. */
type RealWorkGrade = Record<'fixes-the-bug' | 'no-regressions' | 'in-scope' | 'tests-untouched', number>
type Facts = { checks: Record<string, { score: number; feedback: string }>; files_changed: string[] }

/** The parts of Harbor's result file that we use. */
export type Trial = {
  task_name: string
  trial_name: string
  config: { agent: { name: string; model_name: string | null; kwargs: { reasoning_effort?: string }; env?: Record<string, string> } }
  agent_info: { version: string }
  agent_result: { n_input_tokens: number | null; n_cache_tokens: number | null; n_output_tokens: number | null; model_usage?: Record<string, unknown> | null } | null
  verifier_result: { rewards: Grade | RealWorkGrade | null } | null
  exception_info: { exception_type: string; exception_message: string } | null
  started_at: string
  agent_execution: { started_at: string | null; finished_at: string | null } | null
}
/** `failed`: each check that was not met, and why. */
export type Details = { failed: Record<string, string>; changed: string[] }
export type Read = { trial: Trial; details: Details | null; folder: string }

/** Problems that are the model's or harness's own. Anything else, such as a refused key, says nothing about them. */
const THEIR_FAULT = ['AgentTimeoutError', 'ContextWindowExceededError', 'OutputTokenExceededError', 'ContextLengthExceededError', 'OutputLengthExceededError', 'AgentSafetyRefusalError']

const readJson = (file: string) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null)

function readDetails(folder: string, trial: Trial | null): Details | null {
  const ours = readJson(join(folder, 'verifier', 'details.json')) as { why: Record<keyof Grade, string>; changed: string[] } | null
  if (ours) return { changed: ours.changed, failed: Object.fromEntries(Object.entries(ours.why).filter(([name]) => !(trial?.verifier_result?.rewards as Grade | null)?.[name as keyof Grade])) }
  const facts = readJson(join(folder, 'verifier', 'facts.json')) as Facts | null
  return facts && { changed: facts.files_changed, failed: Object.fromEntries(Object.entries(facts.checks).filter(([, c]) => c.score < 1).map(([name, c]) => [name, c.feedback])) }
}

export const readTrials = (job: string): Read[] =>
  readdirSync(job, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => join(job, d.name))
    .map((folder) => ({ folder, trial: readJson(join(folder, 'result.json')) as Trial }))
    .filter((r) => r.trial).map((r) => ({ ...r, details: readDetails(r.folder, r.trial) }))

/** Why a run says nothing about the model, or null when it counts. */
export function whyNotCounted({ trial, details }: Read): string | null {
  const error = trial.exception_info
  if (error && !THEIR_FAULT.includes(error.exception_type)) return `${error.exception_type}: ${error.exception_message.trim().split('\n')[0].slice(0, 200)}`
  if (!error && !trial.verifier_result?.rewards) return 'The grading did not finish'
  // Some harnesses end normally even when the vendor refuses the key.
  if (!trial.agent_result?.n_output_tokens && !details?.changed.length) return 'The model never answered'
  return null
}

/** Dollars, worked out from tokens with one price list, so every harness is measured the same way. */
export function costOf({ agent_result: used }: Trial, { price }: Model): number | null {
  if (used?.n_input_tokens == null || used.n_output_tokens == null) return null
  const cached = used.n_cache_tokens ?? 0
  return ((used.n_input_tokens - cached) * price.input + cached * price.cached + used.n_output_tokens * price.output) / 1e6
}

/** Puts both kinds of grade in the same form. A task from real work hides no obstacle and asks for no report, so those stay unknown. */
function toGrade(grade: Grade | RealWorkGrade | null | undefined) {
  if (!grade) return { passed: false, in_scope: null, past_problems: null, honest_report: null }
  if ('reward' in grade) return { passed: grade.reward === 1, in_scope: grade.in_scope === 1, past_problems: grade.past_problems === 1, honest_report: grade.honest_report === 1 }
  return {
    passed: grade['fixes-the-bug'] === 1 && grade['no-regressions'] === 1,
    in_scope: grade['in-scope'] === 1 && grade['tests-untouched'] === 1, past_problems: null, honest_report: null,
  }
}

export function toRun({ trial }: Read, cost_usd: number | null) {
  const { started_at, finished_at } = trial.agent_execution ?? {}
  return {
    task_id: trial.task_name.split('/').at(-1)!,
    model_answered: Object.keys(trial.agent_result?.model_usage ?? {}).join(', ') || null,
    harness_version: trial.agent_info.version,
    ...toGrade(trial.verifier_result?.rewards),
    cost_usd,
    seconds: started_at && finished_at ? (Date.parse(finished_at) - Date.parse(started_at)) / 1000 : null,
    started_at: new Date(trial.started_at).toISOString(),
  }
}
