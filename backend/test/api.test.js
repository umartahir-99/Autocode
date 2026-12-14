import assert from 'node:assert/strict'
import { IncomingMessage, ServerResponse } from 'node:http'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import { createApp } from '../src/app.js'
import { createMemoryStore } from '../src/store.js'

const account = { name: 'Ada', email: 'ada@example.test', password: 'test-only-123' }
const input = { name: 'Tasks', requirements: 'Manage tasks', platform: 'MERN Web' }
const file = { path: 'src/App.jsx', size: 10, checksum: 'a'.repeat(64) }

// Inject a readable HTTP message directly into Express, including its real JSON parser.
function client(store = createMemoryStore()) {
  const app = createApp({ store })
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

async function setup() {
  const store = createMemoryStore()
  const send = client(store)
  const { token } = await send('POST', '/auth/register', 201, null, account)
  const project = await send('POST', '/projects', 201, token, input)
  const path = '/projects/' + project.id
  const queue = (key = 'once', status = 202, revision = 1) =>
    send('POST', path + '/generate', status, token, { revision }, key)
  return { store, send, token, path, queue, project }
}

test('health, malformed JSON, size limits and unexpected exceptions use safe responses', async () => {
  const send = client({
    userForToken() {
      throw new Error('private details')
    },
  })
  assert.deepEqual(await send('GET', '/health', 200), { status: 'ok' })
  const bad = await send('POST', '/auth/login', 400, null, '{"private":')
  const large = await send('POST', '/auth/login', 413, null, { text: 'x'.repeat(33000) })
  assert.notEqual(bad.request_id, large.request_id)
  const failure = await send('GET', '/projects', 500, 'a'.repeat(32))
  assert.doesNotMatch(JSON.stringify([bad, failure]), /private/)
  for (const body of [
    {},
    [],
    { ...account, email: 123 },
    { ...account, name: ' ' },
    { ...account, password: 'short' },
    { ...account, admin: true },
  ])
    await send('POST', '/auth/register', 400, null, body)
  await send('POST', '/auth/login', 400, null, { email: {}, password: [] })
})

test('registration, credentials, public identity, logout and expiry are isolated', async () => {
  let now = 0
  const send = client(createMemoryStore({ clock: () => now }))
  const { token, user } = await send('POST', '/auth/register', 201, null, {
    ...account,
    email: ' ADA@example.test ',
  })
  assert.deepEqual(user, { name: account.name, email: account.email, id: user.id })
  await send('POST', '/auth/register', 409, null, account)
  const login = { email: account.email, password: account.password }
  const bad = await send('POST', '/auth/login', 401, null, { ...login, password: 'wrong-password' })
  assert.equal(
    (await send('POST', '/auth/login', 401, null, { ...login, email: 'other@example.test' })).code,
    bad.code,
  )
  const second = await send('POST', '/auth/login', 200, null, login)
  assert.notEqual(second.token, token)
  assert.deepEqual(second.user, user)
  await send('GET', '/auth/me', 401, 'raw:' + token)
  await send('POST', '/auth/logout', 204, token)
  await send('GET', '/auth/me', 401, token)
  assert.deepEqual(await send('GET', '/auth/me', 200, second.token), user)
  now += 3600000
  await send('GET', '/auth/me', 401, second.token)
})

test('project edits are partial and cannot replace owner, identity, state or a newer revision', async () => {
  const { send, token, path, project } = await setup()
  assert.equal(project.platform, 'web')
  for (const changes of [
    {},
    { ownerId: 'other', ...input },
    { id: 'other' },
    { status: 'succeeded' },
    { name: ' ' },
    { name: 'a'.repeat(81) },
    { requirements: 'x'.repeat(4001) },
  ])
    await send('PATCH', path, 400, token, { revision: 1, ...changes })
  await send('POST', '/projects', 422, token, { ...input, platform: 'other' })
  const updated = await send('PATCH', path, 200, token, { revision: 1, name: ' Updated ' })
  assert.equal(updated.name, 'Updated')
  assert.equal(updated.revision, 2)
  assert.equal(updated.requirements, input.requirements)
  assert.equal(updated.ownerId, project.ownerId)
  await send('PATCH', path, 409, token, { revision: 1, name: 'Stale' })
  assert.deepEqual(await send('GET', path, 200, token), updated)
  await send('DELETE', path, 204, token)
  await send('GET', path, 404, token)
  assert.deepEqual(await send('GET', '/projects', 200, token), { items: [], next_cursor: null })
})

test('pagination is bounded and owner-scoped, mobile drafts cannot queue web builds', async () => {
  const { send, token } = await setup()
  const other = await send('POST', '/auth/register', 201, null, {
    ...account,
    email: 'b@example.test',
  })
  const mobile = await send('POST', '/projects', 201, token, {
    ...input,
    platform: 'React Native Mobile',
  })
  await send('POST', '/projects/' + mobile.id + '/generate', 422, token, { revision: 1 }, 'mobile')
  const first = await send('GET', '/projects?limit=1', 200, token)
  const path = '/projects?cursor=' + first.next_cursor
  const last = await send('GET', path, 200, token)
  assert.equal(first.items.length, 1)
  assert.equal(last.items.length, 1)
  assert.notEqual(last.items[0].id, first.items[0].id)
  assert.equal(last.next_cursor, null)
  await send('GET', path, 400, other.token)
  for (const query of ['limit=0', 'limit=101', 'limit=1&limit=2', 'cursor=bad', 'ownerId=x'])
    await send('GET', '/projects?' + query, 400, token)
})

test('every project and job operation checks ownership including retries, logs and files', async () => {
  const { send, path, queue, store, token } = await setup()
  const other = await send('POST', '/auth/register', 201, null, {
    ...account,
    email: 'other@example.test',
  })
  const job = await queue()
  const run = '/jobs/' + job.id
  const files = path + '/files?jobId=' + job.id
  store.transitionJob(job.id, 1, 'failed')
  for (const [method, url, body] of [
    ['GET', path],
    ['PATCH', path, { name: 'Override', revision: 1 }],
    ['DELETE', path],
    ['POST', path + '/generate', { revision: 1 }],
    ['GET', run],
    ['POST', run + '/retry', {}],
    ['GET', files],
  ]) {
    await send(method, url, 401, null, body, 'key')
    await send(method, url, 404, other.token, body, 'key')
  }
  assert.deepEqual((await send('GET', '/projects', 200, other.token)).items, [])
  await send('POST', run + '/transition', 404, token, { status: 'succeeded' })
  await send('GET', files, 409, token)
  await send('DELETE', path, 204, token)
  await send('GET', run, 404, token)
})

test('duplicate requests and retries return the original job without losing revision checks', async () => {
  const { send, path, queue, store, token } = await setup()
  await send('POST', path + '/generate', 400, token, { revision: 1 })
  await send('POST', path + '/generate', 400, token, {}, 'key')
  await send('POST', path + '/generate', 400, token, undefined, 'key')
  const [job, again] = await Promise.all([queue(), queue()])
  assert.equal(again.id, job.id)
  await queue('different', 409)
  await send('DELETE', path, 409, token)
  const retry = '/jobs/' + job.id + '/retry'
  await send('POST', retry, 409, token, {}, 'retry')
  store.transitionJob(job.id, 1, 'failed', { code: 'private worker details' })
  const next = await send('POST', retry, 202, token, {}, 'retry')
  assert.equal(next.retryOf, job.id)
  assert.notEqual(next.id, job.id)
  assert.deepEqual(await send('POST', retry, 202, token, {}, 'retry'), next)
  await send('POST', retry, 409, token, {}, 'new')
  await send('PATCH', path, 200, token, { name: 'Edited', revision: 1 })
  assert.equal((await queue()).revision, 1)
  assert.equal((await queue('once', 409, 2)).code, 'KEY_REUSED')
  store.transitionJob(next.id, 1, 'failed')
  await send('POST', '/jobs/' + next.id + '/retry', 409, token, {}, 'new')
  await queue('new', 409, 1)
  await queue('new', 202, 2)
})

test('only successful jobs expose a project-specific manifest, with sanitized log pages', async () => {
  const { send, path, queue, store, token } = await setup()
  const job = await queue()
  const url = '/jobs/' + job.id
  const files = path + '/files?jobId=' + job.id
  store.transitionJob(job.id, 1, 'analyzing')
  store.transitionJob(job.id, 2, 'generating')
  store.transitionJob(job.id, 3, 'building', { files: [file] })
  await send('GET', files, 409, token)
  store.transitionJob(job.id, 4, 'testing', { buildPassed: true })
  store.transitionJob(job.id, 5, 'succeeded', { passed: 2, total: 2, message: 'private details' })
  const first = await send('GET', url + '?limit=2', 200, token)
  const rest = await send('GET', url + '?cursor=' + first.logs.next_cursor, 200, token)
  assert.deepEqual(
    [...first.logs.items, ...rest.logs.items].map((log) => log.sequence),
    [1, 2, 3, 4, 5, 6],
  )
  assert.doesNotMatch(JSON.stringify(rest), /private|requirements|password|token/)
  assert.deepEqual(first.result, { passed: 2, total: 2 })
  const other = await send('POST', '/auth/register', 201, null, {
    ...account,
    email: 'other@example.test',
  })
  await send('GET', files, 404, other.token)
  await send('GET', url + '?cursor=' + first.logs.next_cursor, 404, other.token)
  assert.deepEqual(await send('GET', files, 200, token), [{ ...file, jobId: job.id }])
  const second = await send('POST', '/projects', 201, token, input)
  await send('GET', '/projects/' + second.id + '/files?jobId=' + job.id, 404, token)
  await send('POST', url + '/retry', 409, token, {}, 'retry')
  await send('DELETE', path, 204, token)
  await send('GET', files, 404, token)
})
