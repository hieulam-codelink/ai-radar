import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lateDays, lateFee } from '../src/fees.ts'
import { overdue } from '../src/report.ts'

const loan = (due: string, returned: string | null) => ({ id: 1, member: 1, title: 'Dune', borrowed: '2026-03-01', due, returned })
const holidays = ['2026-04-03', '2026-12-25', '2026-12-26']

test('returned on the due date is free', () => assert.equal(lateFee(loan('2026-03-16', '2026-03-16'), holidays), 0))
test('due Saturday, returned Monday is one day', () => assert.equal(lateFee(loan('2026-03-14', '2026-03-16'), holidays), 50))
test('due on a closed day', () => assert.equal(lateFee(loan('2026-03-15', '2026-03-16'), holidays), 50))
test('holidays and Sundays in between are free', () => assert.equal(lateDays('2026-12-24', '2026-12-28', holidays), 1))
test('a normal week', () => assert.equal(lateFee(loan('2026-03-16', '2026-03-20'), holidays), 200))
test('the overdue list counts the same way', () => {
  assert.equal(overdue([loan('2026-03-16', null)], '2026-03-20', holidays)[0].daysLate, 4)
  assert.equal(overdue([loan('2026-03-15', null)], '2026-03-17', holidays)[0].daysLate, 2)
})
