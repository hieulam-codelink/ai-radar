import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { fileURLToPath } from 'node:url'

export function openDb(file: string) {
  const raw = new Database(file)
  raw.pragma('journal_mode = WAL')
  raw.pragma('foreign_keys = ON')
  raw.pragma('busy_timeout = 5000')
  const db = drizzle(raw)
  migrate(db, { migrationsFolder: fileURLToPath(new URL('../migrations', import.meta.url)) })
  return { db, raw }
}

export type Radar = ReturnType<typeof openDb>

export const dataDir = process.env.DATA_DIR ?? fileURLToPath(new URL('../data', import.meta.url))
