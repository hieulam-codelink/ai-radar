import { serve } from '@hono/node-server'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createApi } from './api.ts'
import { dataDir, openDb } from './db.ts'
import { createCollector, readTimes } from './schedule.ts'
import { createSlack } from './slack.ts'

mkdirSync(dataDir, { recursive: true })
const radar = openDb(join(dataDir, 'radar.db'))
const collector = createCollector(radar, { times: readTimes(process.env.COLLECT_AT ?? ''), dataDir, backupDir: process.env.BACKUP_DIR })
const api = createApi(radar, { collector, slack: createSlack(process.env.SLACK_WEBHOOK_URL) })
const server = serve({ fetch: api.fetch, port: 8787, hostname: process.env.HOST ?? '127.0.0.1' }, ({ port }) => console.log(`API ready on port ${port}`))
const timer = collector.start()

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => { clearInterval(timer); server.close(() => { radar.raw.close(); process.exit(0) }) })
}
