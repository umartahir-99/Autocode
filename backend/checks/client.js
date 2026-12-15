import assert from 'node:assert/strict'
import { IncomingMessage, ServerResponse } from 'node:http'
import { PassThrough } from 'node:stream'
// Inject a readable HTTP message directly into Express, including its real JSON parser.
export function apiClient(app) {
  return async (method, path, status, token, body, key) => {
    // Express checks for a readable transport before it processes a body.
    const stream = new PassThrough()
    const req = new IncomingMessage(stream)
    req.method = method
    req.url = '/api' + path
    req.headers = {}
    if (token)
      req.headers.authorization = token.startsWith('raw:') ? token.slice(4) : 'Bearer ' + token
    if (key) req.headers['idempotency-key'] = key
    if (body !== undefined) {
      const bytes = Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))
      req.headers['content-type'] = 'application/json'
      req.headers['content-length'] = String(bytes.length)
      req.push(bytes)
    }
    req.push(null)
    req.complete = true
    const res = new ServerResponse(req)
    const raw = await new Promise((resolve, reject) => {
      res.end = (chunk) => resolve(chunk?.toString())
      app.handle(req, res, (err) => reject(err ?? new Error('Unhandled route')))
    })
    assert.equal(req.socket, stream)
    assert.equal(res.socket, null)
    assert.equal(res.statusCode, status, method + ' ' + path + ' received ' + res.statusCode)
    assert.ok(res.getHeader('x-request-id'))
    if (status === 204) return assert.ok(!raw)
    assert.match(res.getHeader('content-type'), /^application\/json/)
    const result = JSON.parse(raw)
    if (status >= 400) {
      assert.equal(result.error.request_id, res.getHeader('x-request-id'))
      assert.ok(result.error.code && result.error.message)
      assert.deepEqual(Object.keys(result.error).sort(), ['code', 'message', 'request_id'])
      return result.error
    }
    return result.data ?? result
  }
}
