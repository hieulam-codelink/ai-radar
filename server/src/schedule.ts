import { mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { collectAll } from './collect.ts'
import type { Radar } from './db.ts'
import { type Source, sources } from './sources.ts'

const at = (day: Date, time: string, addDays = 0) => {
  const [hours, minutes] = time.split(':').map(Number)
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + addDays, hours, minutes)
}

export function readTimes(text: string): string[] {
  const times = text.split(',').map((t) => t.trim()).filter(Boolean).sort()
  const wrong = times.find((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))
  if (wrong) throw new Error(`COLLECT_AT has a wrong time: "${wrong}". Write it like 08:00,13:00,18:00`)
  return times
}

export const nextRun = (times: string[], now: Date) => [0, 1].flatMap((d) => times.map((t) => at(now, t, d))).find((slot) => slot > now) ?? null

/** Due when a planned time has passed since the last run. So a run missed while the computer slept happens once it wakes. */
export function isDue(times: string[], last: Date | null, now: Date) {
  const passed = [-1, 0].flatMap((d) => times.map((t) => at(now, t, d))).filter((slot) => slot <= now).at(-1)
  return passed !== undefined && (last === null || last < passed)
}

const KEEP_BACKUPS = 14

/** One file per day. The newest 14 are kept. */
export async function backUp({ raw }: Radar, dir: string, now: Date) {
  mkdirSync(dir, { recursive: true })
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
  await raw.backup(join(dir, `radar-${day}.db`))
  const old = readdirSync(dir).filter((f) => /^radar-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort().slice(0, -KEEP_BACKUPS)
  for (const file of old) rmSync(join(dir, file))
}

export type Collector = ReturnType<typeof createCollector>

/** Runs collections one at a time, by schedule or by request. */
export function createCollector(radar: Radar, options: { times: string[]; dataDir: string; backupDir?: string; from?: Source[] }) {
  let running: ReturnType<typeof collectAll> | null = null

  const lastStart = () => {
    const row = radar.raw.prepare("SELECT max(at) at FROM events WHERE action = 'started collecting'").get() as { at: string | null }
    return row.at ? new Date(row.at) : null
  }

  const collect = (actor: string) => {
    running ??= collectAll(radar, options.from ?? sources, options.dataDir, actor).finally(() => { running = null })
    return running
  }

  const tick = async () => {
    if (running || !isDue(options.times, lastStart(), new Date())) return
    const results = await collect('job:schedule')
    const broken = results.filter((r) => !r.ok)
    console.log(`Collected ${results.length - broken.length} of ${results.length} sources${broken.length ? `. Broken: ${broken.map((r) => r.id).join(', ')}` : ''}`)
    if (options.backupDir) await backUp(radar, options.backupDir, new Date())
  }

  return {
    collect,
    status: () => ({ collecting: running !== null, next_run_at: nextRun(options.times, new Date())?.toISOString() ?? null }),
    start() {
      const safeTick = () => tick().catch((error) => console.error('The planned collection failed:', error))
      void safeTick()
      return setInterval(safeTick, 60_000)
    },
  }
}
