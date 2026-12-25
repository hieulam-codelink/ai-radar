import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const HOME = join(import.meta.dirname, '..')

/** `address`: the only internet address an agent may reach in a task from real work. */
export type Model = { api_name: string; host: string; address: string; key: string; price: { input: number; cached: number; output: number } }
export type Setup = { id: string; harness: string; harness_name: string; version: string; model: string; effort: string | null; connection?: object; off?: string }

export const { models, setups } = JSON.parse(readFileSync(join(HOME, 'setups.json'), 'utf8')) as { models: Record<string, Model>; setups: Setup[] }
const folders = (parent: string) => readdirSync(join(HOME, parent), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
/** Small made-up tasks. They check the grading and the working style. */
export const practice = folders('tasks')
/** Tasks from real merged changes, built with agent-eval-loop. */
export const realWork = folders('relai/tests')
export const taskNames = [...practice, ...realWork]
export const taskFolder = (task: string) => join(HOME, practice.includes(task) ? 'tasks' : 'relai/tests', task)

/** One harness with one model, in the form Harbor expects. */
export const toAgent = (setup: Setup) => ({
  name: setup.harness,
  model_name: models[setup.model].api_name,
  model_api_key_name: models[setup.model].key,
  extra_allowed_hosts: [models[setup.model].address],
  ...setup.connection,
  kwargs: { version: setup.version, ...(setup.effort && { reasoning_effort: setup.effort }) },
})
