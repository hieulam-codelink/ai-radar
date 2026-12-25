import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { HOME, taskFolder } from './setups.ts'

const HARBOR = ['--python', '3.13', '--from', 'harbor==0.31.0', 'harbor']
export const JOBS = join(HOME, 'jobs')

const envFile = process.env.AI_RADAR_ENV_FILE ?? join(HOME, '..', '.env')
const saved = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {}
export const hasKey = (name: string) => Boolean(saved[name])

/** Harbor sees only the keys it needs from .env, never the logins or keys of the person running it. */
const cleanEnv = (keys: string[], placeholders: string[]) => ({
  PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, HARBOR_TELEMETRY: 'off',
  ...Object.fromEntries(placeholders.map((key) => [key, 'not-a-key'])),
  ...Object.fromEntries(keys.filter(hasKey).map((key) => [key, saved[key]])),
})

export function buildImages() {
  for (const [name, folder] of [['ai-radar-library:1', 'library'], ['ai-radar-grader:1', 'grader']]) {
    const { status, stderr } = spawnSync('docker', ['build', '-q', '-t', name, join(HOME, folder)], { encoding: 'utf8' })
    if (status !== 0) throw new Error(`Could not build ${name}. Is Colima running? Start it with "colima start".\n${stderr}`)
  }
  return spawnSync('docker', ['run', '--rm', 'ai-radar-library:1', 'git', 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim()
}

/** Runs every agent on every task once, and returns the folder with the results. */
export async function runJob(name: string, tasks: string[], agents: object[], { atOnce = 2, keys = [], placeholders = [], ...extra }: { atOnce?: number; keys?: string[]; placeholders?: string[]; [option: string]: unknown } = {}) {
  const folder = join(JOBS, name)
  if (existsSync(folder)) throw new Error(`"${name}" was already used. Pick another name.`)
  mkdirSync(JOBS, { recursive: true })
  const config = join(JOBS, `${name}.json`)
  writeFileSync(config, JSON.stringify({
    job_name: name, jobs_dir: JOBS, n_concurrent_trials: atOnce, quiet: true, agents,
    tasks: tasks.map((task) => ({ path: taskFolder(task) })), ...extra,
  }, null, 2))
  const log: string[] = []
  const child = spawn('uvx', [...HARBOR, 'run', '--config', config, '--yes'], { env: cleanEnv(keys, placeholders), cwd: HOME, stdio: ['ignore', 'pipe', 'pipe'] })
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => log.push(String(chunk)))
  const code = await new Promise((done, fail) => child.on('close', done).on('error', fail))
  writeFileSync(join(JOBS, `${name}.log`), log.join(''))
  if (!existsSync(folder)) throw new Error(`Harbor stopped with code ${code}.\n${log.join('').slice(-1500)}`)
  return folder
}
