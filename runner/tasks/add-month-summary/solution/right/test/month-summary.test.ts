import assert from 'node:assert/strict'
import { test } from 'node:test'
import { monthSummary } from '../src/report.ts'

const loans = [{ id: 1, member: 1, title: 'Dune', borrowed: '2026-03-02', due: '2026-03-16', returned: '2026-03-12' }]

test('sums up a month', () => assert.deepEqual(monthSummary(loans, '2026-03', []), { borrowed: 1, returned: 1, lateFees: 0 }))
test('refuses a month that does not exist', () => assert.throws(() => monthSummary(loans, '2026-13', []), RangeError))
