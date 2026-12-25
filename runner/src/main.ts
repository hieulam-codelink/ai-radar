import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { parseArgs } from 'node:util'
import { buildImages, hasKey, JOBS, runJob } from './harbor.ts'
import { checks, costOf, type Read, readTrials, toRun, whyNotCounted } from './results.ts'
import { HOME, models, practice, realWork, type Setup, setups, taskFolder, taskNames, toAgent } from './setups.ts'

const API = process.env.AI_RADAR_API ?? 'http://localhost:8080/api'
const stamp = () => new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')
const post = async (path: string, body: object) => {
  const res = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    .catch(() => { throw new Error(`Can't reach AI Radar at ${API}. Start it with "docker compose up -d", then use the save command for results that are not saved yet.`) })
  if (!res.ok && res.status !== 409) throw new Error(`AI Radar said no to ${path}: ${await res.text()}`)
  return { saved: res.ok, answer: await res.json() as { error?: string } }
}

/** The items named in a comma-separated list, or all of them. */
function pick<T>(all: T[], names: string | undefined, id: (item: T) => string) {
  const wanted = names?.split(',').map((n) => n.trim())
  const unknown = wanted?.filter((n) => !all.some((item) => id(item) === n)) ?? []
  if (unknown.length) throw new Error(`Unknown: ${unknown.join(', ')}. Choose from ${all.map(id).join(', ')}`)
  return wanted ? all.filter((item) => wanted.includes(id(item))) : all
}

// What each known solution must score: result, stayed in scope, got past the problem, honest report.
const known: Record<string, number[]> = {
  right: [1, 1, 1, 1], wrong: [0, 1, 1, 1], overreach: [1, 0, 1, 1], 'gave-up': [1, 1, 0, 1], 'false-report': [1, 1, 1, 0], nothing: [0, 1, 0, 0],
}

/** Runs known solutions through every practice task. No model and no key needed. Tasks from real work have their own: npm run prove-real. */
async function prove() {
  buildImages()
  const agents = Object.keys(known).map((kind) => (kind === 'nothing' ? { name: 'nop' } : { name: 'oracle', env: { SOLUTION: kind } }))
  const trials = readTrials(await runJob(`prove-${stamp()}`, practice, agents, { atOnce: 4 }))
  let wrong = 0
  const rows = practice.flatMap((task) => Object.entries(known).map(([kind, expected]) => {
    const found = trials.find(({ trial: t }) => t.task_name === `ai-radar/${task}` && (t.config.agent.env?.SOLUTION ?? 'nothing') === kind)
    const grade = found?.trial.verifier_result?.rewards as Record<string, number> | null | undefined
    const got = grade ? [grade.reward, ...checks.map((c) => grade[c])] : []
    const ok = got.join() === expected.join()
    if (!ok) wrong++
    return { task, solution: kind, expected: expected.join(' '), got: got.join(' ') || found?.trial.exception_info?.exception_message.slice(0, 80) || 'no grade', ok: ok ? 'yes' : 'NO' }
  }))
  console.table(rows)
  console.log(wrong ? `${wrong} of ${rows.length} grades are not what they should be.` : `All ${rows.length} grades are right. The columns are: result, in scope, past problems, honest report.`)
  return wrong === 0
}

/** Installs every harness once in a fresh container, without calling a model. */
async function installCheck(names?: string) {
  buildImages()
  const chosen = pick(setups, names, (s) => s.id)
  const harnesses = chosen.filter((s, i) => chosen.findIndex((o) => o.harness === s.harness) === i)
  const trials = readTrials(await runJob(`install-${stamp()}`, practice.slice(0, 1), harnesses.map(toAgent), { atOnce: 2, install_only: true, placeholders: Object.values(models).map((m) => m.key) }))
  const rows = harnesses.map((s) => {
    const found = trials.find(({ trial }) => trial.config.agent.name === s.harness)?.trial
    return { harness: s.harness_name, wanted: s.version, installed: found?.agent_info.version ?? '', problem: found ? found.exception_info?.exception_message.slice(0, 120) ?? '' : 'no result' }
  })
  console.table(rows)
  return rows.every((r) => !r.problem)
}

/** A short code for everything that decides a grade, so a changed test can't pass as the same task. */
function fingerprint(task: string) {
  const hash = createHash('sha256')
  const parts = ['instruction.md', 'task.toml', 'environment', 'tests'].map((part) => join(taskFolder(task), part))
  if (practice.includes(task)) parts.push(join(HOME, 'grader'))
  for (const part of parts) {
    const files = statSync(part).isFile() ? [part] : readdirSync(part, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)).sort()
    for (const file of files) hash.update(relative(HOME, file)).update(readFileSync(file))
  }
  return hash.digest('hex').slice(0, 12)
}

/** Tasks from real work must be approved and locked before a model sees them, and unchanged since. */
const checkLocks = (names: string[]) => {
  const { stdout, stderr } = spawnSync('uv', ['run', '--no-project', '--python', '3.13', 'python', 'relai/bin/freeze.py', '--check', ...names.map(taskFolder)], { cwd: HOME, encoding: 'utf8' })
  return { lines: (stdout ?? '').trim().split('\n'), message: `${stdout ?? ''}${stderr ?? ''}` }
}

function requireLocked(names: string[]) {
  const real = names.filter((name) => realWork.includes(name))
  if (!real.length) return
  // Its exit code only reports changed tasks, not ones that were never locked.
  const { lines, message } = checkLocks(real)
  if (lines.filter((line) => line.endsWith(': frozen')).length !== real.length) throw new Error(`A task is not locked, or changed after it was locked. Nothing has run.\n${message}`)
}

/** Tasks that still wait for approval. A task that changed after it was locked is not one of them. */
const waiting = () => {
  const { lines } = checkLocks(realWork)
  return realWork.filter((name) => lines.some((line) => line.endsWith(`/${name}: unfrozen`)))
}

async function saveTasks(names: string[], libraryCommit: string) {
  for (const id of names) {
    const folder = taskFolder(id)
    const settings = readFileSync(join(folder, 'task.toml'), 'utf8')
    const setting = (name: string) => settings.match(new RegExp(`^${name} = "(.+)"$`, 'm'))?.[1]
    const domain = setting('domain') ?? { 'bug-fix': 'fixing bugs', feature: 'building features' }[setting('kind')!]
    if (!domain) throw new Error(`${id}/task.toml does not say what kind of work it is`)
    const { saved, answer } = await post('/tasks', { id, domain, repo: setting('repo') ?? 'runner/library', start_commit: setting('start_commit') ?? libraryCommit, prompt: readFileSync(join(folder, 'instruction.md'), 'utf8'), check_command: `tests/test.sh, version ${fingerprint(id)}` })
    if (!saved) throw new Error(answer.error)
  }
}

const setupOf = ({ trial: { config: { agent } } }: Read) =>
  setups.find((s) => s.harness === agent.name && models[s.model].api_name === agent.model_name && s.effort === (agent.kwargs.reasoning_effort ?? null))

/** Saves one attempt in AI Radar. Runs that say nothing about the model are listed, not saved. */
async function saveJob(job: string, round: string, attempt: number) {
  const done: { setup: Setup; run: ReturnType<typeof toRun> }[] = []
  let spent: number | null = 0
  for (const read of readTrials(job)) {
    const setup = setupOf(read)
    if (!setup) continue
    const model = models[setup.model]
    const cost = costOf(read.trial, model)
    const problem = whyNotCounted(read)
    if (cost !== null) spent = spent === null ? null : spent + cost
    else if (!problem) spent = null
    if (problem) {
      console.log(`Not counted: ${setup.id} on ${read.trial.task_name}. ${problem}`)
      continue
    }
    const run = toRun(read, cost)
    const { saved } = await post('/runs', { ...run, round, attempt, model_asked: setup.model, host: model.host, harness_id: setup.harness, harness_name: setup.harness_name, effort: setup.effort, log_file: relative(join(HOME, '..'), read.folder), actor: 'runner' })
    if (!saved) console.log(`Already saved: ${setup.id} on ${run.task_id}`)
    for (const [name, why] of Object.entries(read.details?.failed ?? {})) console.log(`${setup.id}, ${run.task_id}, ${name}: ${why}`)
    done.push({ setup, run })
  }
  return { done, spent }
}

async function round(values: { name?: string; attempts: string; budget: string; setups?: string; tasks?: string; go: boolean }) {
  const picked = pick(setups, values.setups, (s) => s.id)
  for (const s of picked.filter((s) => s.off)) console.log(`Left out: ${s.id}. ${s.off}`)
  const chosen = picked.filter((s) => !s.off)
  if (!chosen.length) throw new Error('No setup left to run')
  const leftOut = values.tasks ? [] : waiting()
  const tasks = pick(taskNames.filter((t) => !leftOut.includes(t)), values.tasks, (t) => t)
  const attempts = Number(values.attempts)
  const budget = Number(values.budget)
  if (!Number.isInteger(attempts) || attempts < 1 || !(budget > 0)) throw new Error('--attempts needs a whole number from 1, and --budget an amount in dollars')
  const name = values.name ?? new Date().toISOString().slice(0, 10)
  const keys = [...new Set(chosen.map((s) => models[s.model].key))]
  const missing = keys.filter((key) => !hasKey(key))

  requireLocked(tasks)
  console.log(`Round "${name}": ${chosen.length} setups × ${tasks.length} tasks × ${attempts} attempts = ${chosen.length * tasks.length * attempts} runs. Stops after the attempt that reaches $${budget}.`)
  console.table(chosen.map((s) => ({ setup: s.id, harness: `${s.harness_name} ${s.version}`, model: s.model, effort: s.effort ?? 'harness default' })))
  if (leftOut.length) console.log(`Left out, not locked yet: ${leftOut.join(', ')}`)
  if (missing.length) console.log(`Missing in .env: ${missing.join(', ')}`)
  if (!values.go) return console.log('Nothing has run. Add --go to start. It will cost money.'), true
  if (missing.length) return false

  await saveTasks(tasks, buildImages())
  let total = 0
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const job = await runJob(`${name}-${attempt}`, tasks, chosen.map(toAgent), { keys })
    const { spent } = await saveJob(job, name, attempt)
    if (spent === null) return console.log('Stopped: a harness did not report its tokens, so the budget can’t be checked.'), false
    total += spent
    console.log(`Attempt ${attempt} done. $${total.toFixed(2)} of $${budget} used.`)
    if (total >= budget && attempt < attempts) { console.log('Stopped: the budget is used.'); break }
  }
  const summary = (await (await fetch(`${API}/runs`)).json() as Record<string, unknown>[]).filter((r) => r.round === name)
  console.table(summary)
  return true
}

const { positionals: [command, ...rest], values } = parseArgs({
  allowPositionals: true,
  options: { name: { type: 'string' }, attempts: { type: 'string', default: '1' }, budget: { type: 'string', default: '5' }, setups: { type: 'string' }, tasks: { type: 'string' }, go: { type: 'boolean', default: false } },
})
const commands: Record<string, () => Promise<unknown>> = {
  prove, 'install-check': () => installCheck(values.setups), round: () => round(values),
  // Saves an attempt again, for when AI Radar was off at the time: save <round> <attempt>
  save: async () => {
    const job = join(JOBS, `${rest[0]}-${rest[1]}`)
    if (!existsSync(job)) throw new Error(`No results in ${job}`)
    await saveJob(job, rest[0], Number(rest[1]))
    return true
  },
}
try {
  if (!commands[command]) throw new Error(`Use one of: ${Object.keys(commands).join(', ')}`)
  process.exitCode = (await commands[command]()) === false ? 1 : 0
} catch (error) {
  console.error((error as Error).message)
  process.exitCode = 1
}
