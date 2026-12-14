import assert from 'node:assert/strict'
import { ServerResponse } from 'node:http'
import test from 'node:test'
import { createApp } from '../src/app.js'
import { health } from '../src/controllers/health.js'

test('Express serializes the liveness response without a listener', () => {
  const app = createApp()
  const request = { method: 'GET', headers: {} }
  const response = Object.setPrototypeOf(new ServerResponse(request), app.response)

  // Capture the final bytes in memory while exercising Express status, json and send.
  const chunks = []
  response.end = (chunk) => chunks.push(chunk.toString())
  health(request, response)

  assert.equal(response.statusCode, 200)
  assert.equal(response.getHeader('Content-Type'), 'application/json; charset=utf-8')
  assert.deepEqual(chunks, ['{"status":"ok"}'])
  assert.equal(response.socket, null)
})
