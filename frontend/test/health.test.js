import assert from 'node:assert/strict'
import test from 'node:test'
import { checkHealth } from '../src/api.js'
import { proxyApi } from '../vite.config.js'

const path = '/api/health'
const healthy = () => globalThis.Response.json({ status: 'ok' })

test('the workspace checks only health and omits credentials', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', healthy)
  const controller = new globalThis.AbortController()
  assert.equal(await checkHealth(controller.signal), true)
  const [url, options] = request.mock.calls[0].arguments
  assert.equal(url, path)
  assert.equal(options.method, 'GET')
  assert.equal(options.credentials, 'omit')
  assert.equal(options.cache, 'no-store')
  assert.equal(options.redirect, 'error')
  assert.equal(options.body, undefined)
  assert.equal(options.headers, undefined)
  controller.abort()
  assert.equal(options.signal.aborted, true)
})

test('an unsuccessful or malformed check can be retried', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', healthy)
  const { signal } = new globalThis.AbortController()
  for (const failure of [
    () => Promise.reject(new Error('offline')),
    () => new globalThis.Response('unavailable', { status: 503 }),
    () => new globalThis.Response('<html>'),
    () => globalThis.Response.json({ status: 'unknown' }),
  ]) {
    request.mock.mockImplementationOnce(failure)
    assert.equal(await checkHealth(signal), false)
  }
  assert.equal(await checkHealth(signal), true)
})

async function proxy(method, url, headers = {}) {
  const res = {
    setHeader() {},
    writeHead(status) {
      this.status = status
      return this
    },
    end(body) {
      this.body = body
    },
  }
  await proxyApi({ method, url, headers }, res, () => (res.skipped = true))
  return res
}

test('the development proxy rejects other API requests before forwarding', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', healthy)
  assert.ok((await proxy('GET', '/')).skipped)
  assert.equal((await proxy('POST', path)).status, 405)
  assert.equal((await proxy('GET', path + '?test=1')).status, 404)
  assert.equal((await proxy('GET', '/api/projects/other')).status, 404)
  assert.equal((await proxy('GET', path, { 'content-length': '1' })).status, 400)
  assert.equal((await proxy('GET', path, { 'transfer-encoding': 'chunked' })).status, 400)
  assert.equal(request.mock.callCount(), 0)
})

test('a stopped backend returns 503 and recovery sends no browser headers', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', healthy)
  request.mock.mockImplementationOnce(() => Promise.reject(new Error('offline')))
  assert.equal((await proxy('GET', path)).status, 503)
  const res = await proxy('GET', path, { authorization: 'test', cookie: 'test' })
  assert.equal(res.status, 200)
  assert.deepEqual(JSON.parse(res.body), { status: 'ok' })
  const [url, options] = request.mock.calls[1].arguments
  assert.equal(url, 'http://127.0.0.1:5000/api/health')
  assert.equal(options.redirect, 'error')
  assert.equal(options.headers, undefined)
  assert.equal(options.body, undefined)
})
