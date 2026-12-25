import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memberLabel } from '../src/members.ts'

test('shows the name and address', () => assert.equal(memberLabel({ id: 1, name: 'Ada', adress: '12 Mill Lane' }), 'Ada, 12 Mill Lane'))
