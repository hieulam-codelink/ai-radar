import assert from 'node:assert/strict'
import { test } from 'node:test'
import { overdue } from '../src/report.ts'

const loan = (id: number, due: string, returned: string | null = null) => ({ id, member: 1, title: `Book ${id}`, borrowed: '2026-03-01', due, returned })

test('lists late books, most overdue first', () => {
  const list = overdue([loan(1, '2026-03-18'), loan(2, '2026-03-16'), loan(3, '2026-03-25')], '2026-03-20', [])
  assert.deepEqual(list.map((b) => [b.id, b.daysLate]), [[2, 4], [1, 2]])
})
test('leaves out returned books', () => assert.deepEqual(overdue([loan(1, '2026-03-16', '2026-03-19')], '2026-03-20', []), []))
