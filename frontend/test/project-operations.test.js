import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import test from 'node:test'
import { createProject, fetchProject, updateProject, deleteProject } from '../src/api.js'
import { proxyApi } from '../vite.config.js'

const token = 't'.repeat(32)
const id = 'a10c4205-44b2-42c0-92a2-9881d2807f48'
const path = '/api/projects'
const item = path + '/' + id
const origin = 'http://127.0.0.1:5173'
const fields = { name: 'Planner', requirements: 'Track tasks', platform: 'web' }
const draft = {
  ...fields,
  id,
  revision: 1,
  status: 'draft',
  createdAt: '2026-12-16T12:00:00Z',
  updatedAt: '2026-12-16T12:00:00Z',
}

async function proxy(url, method, body, headers = {}) {
  const req = Readable.from(body ? [Buffer.from(body)] : [])
  req.url = url
  req.method = method
  req.headers = {
    host: '127.0.0.1:5173',
    origin,
    authorization: 'Bearer ' + token,
    cookie: 'private',
    ...(body && {
      'content-length': String(Buffer.byteLength(body)),
      'content-type': 'application/json',
    }),
    ...headers,
  }
  const res = new ServerResponse(req)
  res.end = (data) => (res.body = data)
  await proxyApi(req, res)
  assert.equal(res.getHeader('cache-control'), 'no-store')
  return new globalThis.Response(res.body, { status: res.statusCode })
}

test('create, open, edit and delete use the local proxy and expose only project fields', async (t) => {
  const upstream = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const { method, body, headers } = options
    assert.equal(options.redirect, 'error')
    assert.equal(headers.Authorization, 'Bearer ' + token)
    if (url.startsWith('/')) {
      assert.equal(options.cache, 'no-store')
      assert.equal(options.credentials, 'omit')
      return proxy(url, method, body, { authorization: headers.Authorization })
    }
    assert.equal(headers.cookie, undefined)
    upstream.push([method, url, body && JSON.parse(body)])
    if (method === 'DELETE') return new globalThis.Response(null, { status: 204 })
    const data = { ...draft, ownerId: 'private', _id: 'private' }
    if (method === 'PATCH') Object.assign(data, { revision: 2, platform: 'mobile' })
    return globalThis.Response.json({ data }, { status: method === 'POST' ? 201 : 200 })
  })
  const created = await createProject(token, {
    ...fields,
    platform: 'MERN Web',
    revision: 22,
    ownerId: 'other',
  })
  assert.deepEqual(created.project, { ...draft, platform: 'MERN Web', status: 'Draft' })
  assert.deepEqual(await fetchProject(token, id), created)
  const updated = await updateProject(token, created.project, {
    platform: 'React Native Mobile',
    revision: 42,
  })
  assert.equal(updated.project.revision, 2)
  assert.equal(updated.project.platform, 'React Native Mobile')
  assert.deepEqual(await deleteProject(token, id), { deleted: true })
  const base = 'http://127.0.0.1:5000'
  assert.deepEqual(upstream, [
    ['POST', base + path, fields],
    ['GET', base + item, undefined],
    ['PATCH', base + item, { platform: 'mobile', revision: 1 }],
    ['DELETE', base + item, undefined],
  ])
})

test('invalid fields, revisions, origins and unrelated routes never reach Express', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('unexpected request')
  })
  const input = JSON.stringify(fields)
  for (const [url, method, body, headers, status] of [
    [path, 'POST', input, { origin: undefined }, 403],
    [path, 'POST', input, { authorization: undefined }, 401],
    [path, 'POST', input, { 'content-length': '32769' }, 413],
    [path, 'POST', input, { 'content-type': 'text/plain' }, 415],
    [path, 'POST', JSON.stringify({ ...fields, ownerId: 'other' }), {}, 400],
    [path, 'POST', JSON.stringify({ ...fields, requirements: ' ' }), {}, 400],
    [path + '?ownerId=x', 'POST', input, {}, 400],
    [item, 'PATCH', input, {}, 400],
    [item, 'PATCH', JSON.stringify({ revision: 0, name: 'x' }), {}, 400],
    [item, 'PATCH', JSON.stringify({ revision: 1, status: 'draft' }), {}, 400],
    [item, 'DELETE', input, {}, 400],
    [item, 'DELETE', undefined, { origin: 'https://other.test' }, 403],
    [item, 'DELETE', undefined, { authorization: 'bad' }, 401],
    [item + '/generate', 'POST', input, {}, 404],
    [item + '?other=1', 'GET', undefined, {}, 404],
    [item, 'POST', input, {}, 405],
  ])
    assert.equal((await proxy(url, method, body, headers)).status, status)
  assert.deepEqual(await fetchProject(token, '../auth/me'), { error: 'missing' })
  assert.equal(request.mock.callCount(), 0)
})

test('project errors distinguish expiry, missing data, invalid fields and conflicts without retry', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () => Promise.reject(new Error('offline')))
  for (const [status, error, run] of [
    [401, 'expired', () => fetchProject(token, id)],
    [404, 'missing', () => fetchProject(token, id)],
    [400, 'invalid', () => createProject(token, fields)],
    [409, 'conflict', () => updateProject(token, draft, fields)],
    [409, 'conflict', () => deleteProject(token, id)],
    [503, 'unavailable', () => deleteProject(token, id)],
  ]) {
    request.mock.mockImplementationOnce(() => new globalThis.Response('private', { status }))
    assert.deepEqual(await run(), { error })
  }
  assert.deepEqual(await createProject(token, fields), { error: 'unavailable' })
  assert.equal(request.mock.callCount(), 7)
})

test('private error messages and mismatched details never pass through the proxy', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () =>
    globalThis.Response.json({ data: { ...draft, id: 'bad' } }),
  )
  for (const status of [401, 404, 409, 500]) {
    request.mock.mockImplementationOnce(() => new globalThis.Response('private', { status }))
    const response = await proxy(item, 'DELETE')
    assert.equal(response.status, status === 500 ? 503 : status)
    assert.equal(await response.text(), '')
  }
  assert.equal((await proxy(item, 'GET')).status, 503)
})
