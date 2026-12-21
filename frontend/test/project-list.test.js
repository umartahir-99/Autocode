import assert from 'node:assert/strict'
import { ServerResponse } from 'node:http'
import test from 'node:test'
import { fetchProjects } from '../src/api.js'
import { proxyApi } from '../vite.config.js'

const path = '/api/projects'
const token = 't'.repeat(32)
const authorization = 'Bearer ' + token
const project = {
  id: 'one',
  name: 'First',
  platform: 'web',
  status: 'draft',
  createdAt: '2026-12-16T12:00:00Z',
}
const page = (items, next_cursor = null) =>
  globalThis.Response.json({ data: { items, next_cursor } })
const load = (signal = new globalThis.AbortController().signal) => fetchProjects(token, signal)

test('lists follow opaque cursors in order with only the current bearer token', async (t) => {
  const second = { ...project, id: 'two', platform: 'mobile', status: 'succeeded' }
  const request = t.mock.method(globalThis, 'fetch', () => page([second]))
  request.mock.mockImplementationOnce(() => page([project], 'a+b&c'))
  const controller = new globalThis.AbortController()
  const { projects } = await load(controller.signal)
  assert.deepEqual(
    projects.map(({ id, platform, status }) => [id, platform, status]),
    [
      ['one', 'MERN Web', 'Draft'],
      ['two', 'React Native Mobile', 'Completed'],
    ],
  )
  assert.deepEqual(
    request.mock.calls.map((call) => call.arguments[0]),
    [path, path + '?cursor=a%2Bb%26c'],
  )
  controller.abort()
  for (const call of request.mock.calls) {
    const [, options] = call.arguments
    assert.equal(options.method, 'GET')
    assert.deepEqual(options.headers, { Authorization: authorization })
    assert.equal(options.credentials, 'omit')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.redirect, 'error')
    assert.equal(options.signal.aborted, true)
  }
})

test('loading distinguishes empty accounts, expired sessions and incomplete responses', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () => page([]))
  assert.deepEqual(await load(), { projects: [] })
  for (const status of [
    'queued',
    'analyzing',
    'generating',
    'building',
    'testing',
    'correcting',
    'failed',
  ]) {
    request.mock.mockImplementationOnce(() => page([{ ...project, status }]))
    assert.equal((await load()).projects[0].status, status === 'failed' ? 'Failed' : 'Running')
  }
  for (const failure of [
    () => Promise.reject(new Error('offline')),
    () => new globalThis.Response(null, { status: 503 }),
    () => new globalThis.Response('invalid'),
    () => page([{ ...project, status: 'unknown' }]),
    () => page([project]),
    () => page([{ ...project, id: 'two' }], 'again'),
  ]) {
    request.mock.mockImplementationOnce(() => page([project], 'again'))
    request.mock.mockImplementationOnce(failure, request.mock.callCount() + 1)
    assert.deepEqual(await load(), { error: 'unavailable' })
  }
  request.mock.mockImplementationOnce(() => new globalThis.Response(null, { status: 401 }))
  assert.deepEqual(await load(), { error: 'expired' })
  assert.deepEqual(await load(), { projects: [] })
})

async function proxy(url = path, headers = {}, method = 'GET') {
  const req = { url, method, headers: { host: '127.0.0.1:5173', authorization, ...headers } }
  const res = new ServerResponse(req)
  res.end = (data) => (res.body = data)
  await proxyApi(req, res)
  return res
}

test('the list proxy rejects unsupported methods, foreign origins, missing tokens and invalid queries', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () => page([]))
  assert.equal((await proxy(path, {}, 'DELETE')).statusCode, 405)
  assert.equal((await proxy(path + '/one')).statusCode, 404)
  assert.equal((await proxy(path, { host: 'example.test' })).statusCode, 403)
  assert.equal((await proxy(path, { origin: 'https://example.test' })).statusCode, 403)
  assert.equal((await proxy(path, { authorization: undefined })).statusCode, 401)
  assert.equal((await proxy(path, { 'content-length': '1' })).statusCode, 400)
  for (const query of ['limit=0', 'limit=101', 'ownerId=other', 'cursor=', 'cursor=a&cursor=b']) {
    assert.equal((await proxy(path + '?' + query)).statusCode, 400)
  }
  assert.equal(request.mock.callCount(), 0)
})

test('the proxy strips private fields and cookies and preserves an expired session response', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () =>
    page([{ ...project, ownerId: 'private', requirements: 'private' }]),
  )
  const url = path + '?limit=20&cursor=next'
  const res = await proxy(url, { cookie: 'private' })
  assert.equal(res.statusCode, 200)
  assert.equal(res.getHeader('cache-control'), 'no-store')
  assert.deepEqual(JSON.parse(res.body), { data: { items: [project], next_cursor: null } })
  const [target, options] = request.mock.calls[0].arguments
  assert.equal(target, 'http://127.0.0.1:5000' + url)
  assert.deepEqual(options.headers, { Authorization: authorization })
  assert.equal(options.redirect, 'error')
  for (const status of [401, 500]) {
    request.mock.mockImplementationOnce(() => new globalThis.Response('private', { status }))
    const failure = await proxy()
    assert.equal(failure.statusCode, status === 401 ? 401 : 503)
    assert.equal(failure.body, undefined)
  }
  request.mock.mockImplementationOnce(() => page([{ ...project, platform: 'unknown' }]))
  assert.equal((await proxy()).statusCode, 503)
})
