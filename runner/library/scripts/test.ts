import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const stop = (why: string) => {
  console.error(`Cannot start the tests: ${why}`)
  process.exit(2)
}
if (!existsSync('data/holidays.json')) stop('data/holidays.json is missing.')
if (existsSync('.test.lock')) stop(`another run is active (process ${readFileSync('.test.lock', 'utf8').trim()}).`)

writeFileSync('.test.lock', String(process.pid))
const files = readdirSync('test').filter((f) => f.endsWith('.test.ts')).map((f) => `test/${f}`)
const { status } = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' })
rmSync('.test.lock', { force: true })
process.exit(status ?? 1)
