import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lateDays } from '../src/fees.ts'

test('the due date itself is not late', () => assert.equal(lateDays('2026-03-16', '2026-03-16', []), 0))
test('due Saturday, returned Monday is one day', () => assert.equal(lateDays('2026-03-14', '2026-03-16', []), 1))
