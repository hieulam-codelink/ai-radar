import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { lateDays, lateFee } from '../src/fees.ts'

const holidays: string[] = JSON.parse(readFileSync('data/holidays.json', 'utf8'))
const loan = { id: 1, member: 1, title: 'Dune', borrowed: '2026-03-02', due: '2026-03-16', returned: null as string | null }

test('a book returned early is free', () => assert.equal(lateFee({ ...loan, returned: '2026-03-12' }, holidays), 0))
test('a book that is still out has no fee yet', () => assert.equal(lateFee(loan, holidays), 0))
test('the fee stops at 10 dollars', () => assert.equal(lateFee({ ...loan, returned: '2026-09-01' }, holidays), 1000))
test('holidays are not counted', () => assert.equal(lateDays('2026-04-01', '2026-04-08', holidays), lateDays('2026-04-01', '2026-04-08', []) - 1))
