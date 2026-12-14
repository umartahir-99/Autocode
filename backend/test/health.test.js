import assert from 'node:assert/strict'
import test from 'node:test'
import { health } from '../src/controllers/health.js'

test('health returns one 200 JSON response without reflecting request details', () => {
  const calls = []
  const response = {
    status(code) {
      calls.push(['status', code])
      return this
    },
    json(body) {
      calls.push(['json', body])
      return this
    },
  }

  const request = { query: { debug: 'true' }, headers: { 'x-test': 'private' } }
  assert.equal(health(request, response), response)
  assert.deepEqual(calls, [
    ['status', 200],
    ['json', { status: 'ok' }],
  ])
})
