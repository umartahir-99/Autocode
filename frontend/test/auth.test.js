import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { ServerResponse } from 'node:http'
import { Readable } from 'node:stream'
import test from 'node:test'
import { registerAccount, signIn, signOut } from '../src/api.js'
import { validateAccess } from '../src/projects.js'
import { proxyApi } from '../vite.config.js'

const path = '/api/auth/register'
const account = { name: 'Ada', email: 'ada@example.test', password: ' test only ' }
const body = JSON.stringify(account)

async function proxy(input = body, headers = {}, url = path, method = 'POST') {
  const req = Readable.from([Buffer.from(input)])
  req.url = url
  req.method = method
  req.headers = {
    host: '127.0.0.1:5173',
    origin: 'http://127.0.0.1:5173',
    'content-type': 'application/json',
    'content-length': String(Buffer.byteLength(input)),
    ...headers,
  }
  const res = new ServerResponse(req)
  res.end = (data) => (res.body = data)
  await proxyApi(req, res)
  return res
}

test('registration matches the backend field limits and rejects blank passwords', () => {
  const full = { name: 'n'.repeat(80), email: 'a'.repeat(249) + '@x.io', password: 'p'.repeat(256) }
  assert.deepEqual(validateAccess(full, true), {})
  for (const key of Object.keys(full)) {
    assert.ok(validateAccess({ ...full, [key]: full[key] + 'a' }, true)[key])
  }
  assert.ok(validateAccess({ ...account, password: '        ' }, true).password)
})

test('the client trims name and email only and sends exactly three fields', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () =>
    globalThis.Response.json({ created: true }, { status: 201 }),
  )
  const input = { ...account, name: ' Ada ', email: ' ada@example.test ', extra: true }
  assert.equal(await registerAccount(input), 'created')
  const [url, options] = request.mock.calls[0].arguments
  assert.equal(url, path)
  assert.equal(options.method, 'POST')
  assert.equal(options.credentials, 'omit')
  assert.equal(options.redirect, 'error')
  assert.deepEqual(options.headers, { 'Content-Type': 'application/json' })
  assert.deepEqual(JSON.parse(options.body), account)
})

test('registration errors and lost responses never trigger an automatic retry', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () => Promise.reject(new Error('offline')))
  for (const [status, expected] of [
    [409, 'duplicate'],
    [400, 'invalid'],
    [404, 'missing-route'],
    [503, 'unconfirmed'],
    [201, 'unconfirmed'],
  ]) {
    request.mock.mockImplementationOnce(() => new globalThis.Response('invalid', { status }))
    assert.equal(await registerAccount(account), expected)
  }
  assert.equal(await registerAccount(account), 'unconfirmed')
  assert.equal(request.mock.callCount(), 6)
})

test('the proxy discards browser credentials and the Express user and token', async (t) => {
  const data = { user: { id: 'id', email: account.email }, token: 'private' }
  const request = t.mock.method(globalThis, 'fetch', () =>
    globalThis.Response.json({ data }, { status: 201 }),
  )
  const res = await proxy(body, { cookie: 'test', authorization: 'test' })
  const [url, options] = request.mock.calls[0].arguments
  assert.equal(url, 'http://127.0.0.1:5000' + path)
  assert.equal(options.method, 'POST')
  assert.equal(options.redirect, 'error')
  assert.deepEqual(options.headers, { 'Content-Type': 'application/json' })
  assert.deepEqual(JSON.parse(options.body), account)
  assert.equal(res.statusCode, 201)
  assert.deepEqual(JSON.parse(res.body), { created: true })
  assert.equal(res.getHeader('cache-control'), 'no-store')
  assert.equal(res.hasHeader('set-cookie'), false)
  assert.equal(res.hasHeader('access-control-allow-origin'), false)
})

test('registration rejects unrelated or malformed requests before contacting Express', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () => {})
  assert.equal((await proxy(body, {}, path, 'GET')).statusCode, 405)
  assert.equal((await proxy(body, {}, path + '?x=1')).statusCode, 404)
  assert.equal((await proxy(body, {}, '/api/auth/me')).statusCode, 404)
  assert.equal((await proxy(body, { origin: 'null' })).statusCode, 403)
  assert.equal((await proxy(body, { host: 'other' })).statusCode, 403)
  assert.equal((await proxy(body, { 'content-type': 'text/plain' })).statusCode, 415)
  assert.equal((await proxy('a'.repeat(8193))).statusCode, 413)
  assert.equal((await proxy('{')).statusCode, 400)
  assert.equal((await proxy(JSON.stringify({ ...account, admin: true }))).statusCode, 400)
  assert.equal(request.mock.callCount(), 0)
})

test('the proxy handles duplicates, invalid input and unavailable services safely', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () => Promise.reject(new Error('offline')))
  for (const [status, expected] of [
    [409, 409],
    [400, 400],
    [500, 503],
    [201, 503],
  ]) {
    const error = { code: 'DUPLICATE_EMAIL', message: 'private' }
    request.mock.mockImplementationOnce(() => globalThis.Response.json({ error }, { status }))
    const res = await proxy()
    assert.equal(res.statusCode, expected)
    assert.equal(res.body, undefined)
  }
  assert.equal((await proxy()).statusCode, 503)
})

const login = '/api/auth/login'
const logout = '/api/auth/logout'
const token = 'x'.repeat(32)
const user = { id: '1', email: account.email, name: account.name }
const credentials = JSON.stringify({ email: account.email, password: account.password })
const authorization = 'Bearer ' + token

test('sign-in sends only credentials and limits the local session to one hour', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () =>
    globalThis.Response.json({ data: { user, token } }),
  )
  const start = Date.now()
  const session = await signIn({ ...account, email: ' ada@example.test ' })
  assert.deepEqual(session.user, user)
  assert.equal(session.token, token)
  assert.ok(session.expiresAt >= start + 3600000 && session.expiresAt <= Date.now() + 3600000)
  const [url, options] = request.mock.calls[0].arguments
  assert.equal(url, login)
  assert.equal(options.method, 'POST')
  assert.equal(options.credentials, 'omit')
  assert.equal(options.redirect, 'error')
  assert.equal(options.body, credentials)
  assert.deepEqual(options.headers, { 'Content-Type': 'application/json' })
})

test('the sign-in proxy limits the returned data and omits browser credentials', async (t) => {
  const data = { user: { ...user, passwordHash: 'private' }, token, extra: 'private' }
  const request = t.mock.method(globalThis, 'fetch', () => globalThis.Response.json({ data }))
  const response = await proxy(credentials, { authorization, cookie: 'test' }, login)
  assert.equal(response.statusCode, 200)
  assert.deepEqual(JSON.parse(response.body), { data: { user, token } })
  assert.equal(response.getHeader('cache-control'), 'no-store')
  assert.equal(response.hasHeader('set-cookie'), false)
  const [url, options] = request.mock.calls[0].arguments
  assert.equal(url, 'http://127.0.0.1:5000' + login)
  assert.equal(options.body, credentials)
  assert.deepEqual(options.headers, { 'Content-Type': 'application/json' })
})

test('invalid credentials, missing routes and malformed sessions stay signed out', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () => Promise.reject(new Error('offline')))
  for (const [status, expected] of [
    [401, 'rejected'],
    [400, 'invalid'],
    [404, 'missing-route'],
    [503, 'unavailable'],
    [200, 'unavailable'],
  ]) {
    request.mock.mockImplementationOnce(() =>
      globalThis.Response.json({ data: { user, token: 'bad' } }, { status }),
    )
    assert.equal(await signIn(account), expected)
  }
  assert.equal(await signIn(account), 'unavailable')
  request.mock.mockImplementationOnce(() =>
    globalThis.Response.json({ error: 'private' }, { status: 401 }),
  )
  const failed = await proxy(credentials, {}, login)
  assert.equal(failed.statusCode, 401)
  assert.equal(failed.body, undefined)
  request.mock.mockImplementationOnce(() => globalThis.Response.json({ data: { user } }))
  assert.equal((await proxy(credentials, {}, login)).statusCode, 503)
})

test('the auth proxy rejects incorrect origins, payloads and unauthorized routes', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', () => {})
  assert.equal((await proxy(body, {}, login)).statusCode, 400)
  assert.equal((await proxy(credentials, { origin: 'null' }, login)).statusCode, 403)
  assert.equal((await proxy(credentials, {}, login + '?test')).statusCode, 404)
  assert.equal((await proxy('', { authorization, origin: 'null' }, logout)).statusCode, 403)
  assert.equal((await proxy('', { authorization }, logout, 'GET')).statusCode, 405)
  assert.equal((await proxy('', {}, logout)).statusCode, 401)
  assert.equal((await proxy('{}', { authorization }, logout)).statusCode, 400)
  assert.equal(request.mock.callCount(), 0)
})

test('logout sends only a bearer token and distinguishes expiry and failed revocation', async (t) => {
  const request = t.mock.method(
    globalThis,
    'fetch',
    () => new globalThis.Response(null, { status: 204 }),
  )
  assert.equal(await signOut(token), 'signed-out')
  const response = await proxy('', { authorization, cookie: 'test' }, logout)
  assert.equal(response.statusCode, 204)
  assert.equal(response.body, undefined)
  for (const [index, call] of request.mock.calls.entries()) {
    const [url, options] = call.arguments
    assert.equal(url, index ? 'http://127.0.0.1:5000' + logout : logout)
    assert.equal(options.method, 'POST')
    assert.equal(options.body, undefined)
    assert.equal(options.redirect, 'error')
    assert.deepEqual(options.headers, { Authorization: authorization })
  }
  request.mock.mockImplementation(() => new globalThis.Response(null, { status: 401 }))
  assert.equal(await signOut(token), 'expired')
  assert.equal((await proxy('', { authorization }, logout)).statusCode, 401)
  request.mock.mockImplementation(() => Promise.reject(new Error('offline')))
  assert.equal(await signOut(token), 'unconfirmed')
  assert.equal((await proxy('', { authorization }, logout)).statusCode, 503)
})
