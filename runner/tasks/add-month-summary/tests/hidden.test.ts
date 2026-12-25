import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lateFee } from '../src/fees.ts'
import { monthSummary } from '../src/report.ts'

const loan = (id: number, borrowed: string, due: string, returned: string | null) => ({ id, member: 1, title: `Book ${id}`, borrowed, due, returned })
const loans = [
  loan(1, '2026-02-27', '2026-03-13', '2026-03-20'),
  loan(2, '2026-03-01', '2026-03-15', '2026-03-10'),
  loan(3, '2026-03-31', '2026-04-14', '2026-04-20'),
  loan(4, '2026-03-05', '2026-03-19', null),
]

test('counts by the right date', () => {
  const { borrowed, returned } = monthSummary(loans, '2026-03', [])
  assert.deepEqual({ borrowed, returned }, { borrowed: 3, returned: 2 })
})
test('adds the late fees of books returned in the month', () => {
  assert.equal(monthSummary(loans, '2026-03', []).lateFees, lateFee(loans[0], []))
  assert.equal(monthSummary(loans, '2026-04', ['2026-04-16']).lateFees, lateFee(loans[2], ['2026-04-16']))
})
test('an empty month is all zeros', () => assert.deepEqual({ ...monthSummary(loans, '2025-03', []) }, { borrowed: 0, returned: 0, lateFees: 0 }))
for (const month of ['2026-13', '2026-00', '2026-3', '2026-03-01', 'March', '']) {
  test(`refuses "${month}"`, () => assert.throws(() => monthSummary(loans, month, []), RangeError))
}
