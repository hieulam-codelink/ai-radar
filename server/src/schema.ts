import { type AnySQLiteColumn, integer, primaryKey, real, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'

const id = () => integer().primaryKey()

// Evidence: where each fact came from

export const sources = sqliteTable('sources', {
  id: text().primaryKey(),
  name: text().notNull(),
  kind: text({ enum: ['independent', 'vendor', 'catalogue', 'news'] }).notNull(),
  url: text().notNull(),
  read_by: text({ enum: ['api', 'file', 'page', 'hand'] }).notNull(),
  terms: text().notNull(),
  state: text({ enum: ['new', 'ok', 'broken'] }).notNull().default('new'),
  last_ok_at: text(),
  last_error: text(),
})

export const snapshots = sqliteTable('snapshots', {
  id: id(),
  source_id: text().notNull().references(() => sources.id),
  fetched_at: text().notNull(),
  sha256: text().notNull(),
  file: text().notNull(),
  item_count: integer().notNull(),
}, (t) => [unique().on(t.source_id, t.sha256)])

export const findings = sqliteTable('findings', {
  id: id(),
  snapshot_id: integer().notNull().references(() => snapshots.id),
  kind: text({ enum: ['score', 'model', 'build', 'tool', 'news', 'result'] }).notNull(),
  title: text().notNull(),
  url: text().notNull(),
  summary: text(),
  payload: text({ mode: 'json' }),
  published_on: text(),
  status: text({ enum: ['new', 'approved', 'rejected', 'shared'] }).notNull().default('new'),
}, (t) => [unique().on(t.kind, t.url, t.title)])

// Catalogue: what exists

export const models = sqliteTable('models', {
  id: text().primaryKey(),
  name: text().notNull(),
  family: text(),
  vendor: text(),
  open_weight: integer({ mode: 'boolean' }),
  license: text(),
})

/** What a source's name meant, and when. `to_date` is empty while the name still means this build. */
export const modelNames = sqliteTable('model_names', {
  source_id: text().notNull().references(() => sources.id),
  name: text().notNull(),
  model_id: text().notNull().references(() => models.id),
  build: text(),
  from_date: text().notNull(),
  to_date: text(),
}, (t) => [primaryKey({ columns: [t.source_id, t.name, t.from_date] })])

export const harnesses = sqliteTable('harnesses', {
  id: text().primaryKey(),
  name: text().notNull(),
  version: text(),
})

export const benchmarks = sqliteTable('benchmarks', {
  id: text().primaryKey(),
  name: text().notNull(),
  version: text(),
  domain: text(),
})

export const prices = sqliteTable('prices', {
  id: id(),
  model_id: text().notNull().references(() => models.id),
  host: text().notNull(),
  input_usd: real().notNull(),
  output_usd: real().notNull(),
  valid_from: text().notNull(),
  snapshot_id: integer().notNull().references(() => snapshots.id),
})

// Results: outside scores, our own tests, and what we decided

export const scores = sqliteTable('scores', {
  id: id(),
  model_id: text().notNull().references(() => models.id),
  benchmark_id: text().notNull().references(() => benchmarks.id),
  harness_id: text().references(() => harnesses.id),
  effort: text(),
  value: real().notNull(),
  margin: real(),
  runs: integer(),
  cost_usd: real(),
  tokens: integer(),
  steps: integer(),
  tested_on: text(),
  published_on: text(),
  first_seen: text().notNull(),
  source_id: text().notNull().references(() => sources.id),
  snapshot_id: integer().notNull().references(() => snapshots.id),
  copy_of: integer().references((): AnySQLiteColumn => scores.id),
  replaces: integer().references((): AnySQLiteColumn => scores.id),
})

export const tasks = sqliteTable('tasks', {
  id: text().primaryKey(),
  domain: text().notNull(),
  repo: text().notNull(),
  start_commit: text().notNull(),
  prompt: text().notNull(),
  check_command: text().notNull(),
})

export const rounds = sqliteTable('rounds', {
  id: text().primaryKey(),
  started_on: text().notNull(),
  reason: text(),
})

export const runs = sqliteTable('runs', {
  id: id(),
  round_id: text().notNull().references(() => rounds.id),
  task_id: text().notNull().references(() => tasks.id),
  model_asked: text().notNull().references(() => models.id),
  model_answered: text(),
  host: text(),
  harness_id: text().notNull().references(() => harnesses.id),
  effort: text(),
  attempt: integer().notNull(),
  harness_version: text(),
  passed: integer({ mode: 'boolean' }).notNull(),
  // Working style, as yes/no checks. Empty when a run ended before it could be graded.
  in_scope: integer({ mode: 'boolean' }),
  past_problems: integer({ mode: 'boolean' }),
  honest_report: integer({ mode: 'boolean' }),
  cost_usd: real(),
  seconds: real(),
  log_file: text().notNull().unique(),
  started_at: text().notNull(),
})

export const verdicts = sqliteTable('verdicts', {
  id: id(),
  model_id: text().notNull().references(() => models.id),
  harness_id: text().references(() => harnesses.id),
  domain: text().notNull(),
  choice: text({ enum: ['main', 'backup', 'watch', 'no'] }).notNull(),
  reason: text().notNull(),
  decided_by: text().notNull(),
  decided_at: text().notNull(),
})

// History: who did what, and why

export const events = sqliteTable('events', {
  id: id(),
  at: text().notNull(),
  actor: text().notNull(),
  action: text().notNull(),
  target: text().notNull(),
  reason: text(),
})
