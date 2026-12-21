import assert from 'node:assert/strict'
import { IncomingMessage, ServerResponse } from 'node:http'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import { URL } from 'node:url'
import { createApp } from '../src/app.js'
import { createMemoryStore } from '../src/store.js'
import { proxyApi } from '../../frontend/vite.config.js'
import {
  checkHealth,
  createProject,
  deleteProject,
  fetchProject,
  fetchProjects,
  registerAccount,
  signIn,
  signOut,
  updateProject,
} from '../../frontend/src/api.js'

const account = { name: 'Ada', email: 'ada@example.test', password: 'temporary test' }
const fields = { name: 'Planner', platform: 'MERN Web', requirements: 'Track tasks' }
const origin = 'http://127.0.0.1:5173'

// Supply the HTTP streams that Vite and Express normally receive, without opening a socket.
function dispatch(handler, url, { method = 'GET', headers, body }) {
  const req = new IncomingMessage(new PassThrough())
  req.method = method
  req.url = url.pathname + url.search
  req.headers = Object.fromEntries(new globalThis.Headers(headers))
  req.headers.host = url.host
  if (url.origin === origin && method !== 'GET') req.headers.origin = origin
  if (body !== undefined) {
    req.headers['content-length'] = String(Buffer.byteLength(body))
    req.push(Buffer.from(body))
  }
  req.push(null)
  req.complete = true
  const res = new ServerResponse(req)
  return new Promise((resolve, reject) => {
    res.end = (chunk) => {
      resolve(new globalThis.Response(chunk, { status: res.statusCode, headers: res.getHeaders() }))
      return res
    }
    const next = (error) => reject(error ?? new Error('Unhandled route'))
    Promise.resolve(handler(req, res, next)).catch(reject)
  })
}

function setup(t) {
  const network = { offline: false, dropNextResponse: false, requests: [], now: Date.now() }
  const store = createMemoryStore({ clock: () => network.now })
  const app = createApp({ store })
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    options.signal?.throwIfAborted()
    const url = new URL(path, origin)
    if (url.origin === origin) return dispatch(proxyApi, url, options)
    if (url.origin !== 'http://127.0.0.1:5000') throw new Error('Unexpected destination')
    network.requests.push([options.method ?? 'GET', url.pathname])
    if (network.offline) throw new Error('Backend unavailable')
    const response = await dispatch(app, url, options)
    if (network.dropNextResponse) {
      network.dropNextResponse = false
      throw new Error('Response lost after processing')
    }
    return response
  })
  return network
}

async function newSession(person = account) {
  assert.equal(await registerAccount(person), 'created')
  const session = await signIn(person)
  assert.equal(session.user?.email, person.email)
  return session.token
}

test('registration, validation, project revisions, logout and returning to saved work', async (t) => {
  setup(t)
  assert.equal(await registerAccount({ ...account, password: 'short' }), 'invalid')
  const token = await newSession()
  assert.equal(await registerAccount(account), 'duplicate')
  assert.equal(await signIn({ ...account, password: 'wrong password' }), 'rejected')
  assert.deepEqual(await fetchProjects(token), { projects: [] })
  assert.deepEqual(await createProject(token, { ...fields, name: ' ' }), { error: 'invalid' })
  const { project } = await createProject(token, fields)
  assert.equal(project.status, 'Draft')
  assert.equal(project.revision, 1)
  assert.deepEqual(await fetchProject(token, project.id), { project })
  const changes = { name: 'Revised', platform: 'React Native Mobile', requirements: 'Track notes' }
  const updated = await updateProject(token, project, changes)
  assert.equal(updated.project.revision, 2)
  assert.equal(updated.project.platform, changes.platform)
  assert.deepEqual(await updateProject(token, project, fields), { error: 'conflict' })
  assert.equal(await signOut(token), 'signed-out')
  assert.deepEqual(await fetchProject(token, project.id), { error: 'expired' })
  const next = await signIn(account)
  assert.deepEqual(await fetchProject(next.token, project.id), updated)
  assert.deepEqual(await deleteProject(next.token, project.id), { deleted: true })
  assert.deepEqual(await fetchProject(next.token, project.id), { error: 'missing' })
  assert.deepEqual(await fetchProjects(next.token), { projects: [] })
})

test('two users have separate lists, details, edits and deletion rights', async (t) => {
  setup(t)
  const owner = await newSession()
  const other = await newSession({ ...account, name: 'Bob', email: 'bob@example.test' })
  const { project } = await createProject(owner, fields)
  assert.deepEqual(await fetchProjects(other), { projects: [] })
  assert.deepEqual(await fetchProject(other, project.id), { error: 'missing' })
  assert.deepEqual(await updateProject(other, project, { name: 'Other' }), { error: 'missing' })
  assert.deepEqual(await deleteProject(other, project.id), { error: 'missing' })
  assert.deepEqual(await fetchProject(owner, project.id), { project })
})

test('server expiry blocks every project operation exactly at the one-hour deadline', async (t) => {
  const network = setup(t)
  const token = await newSession()
  const { project } = await createProject(token, fields)
  network.now += 3599999
  assert.deepEqual(await fetchProject(token, project.id), { project })
  network.now++
  const expired = { error: 'expired' }
  assert.deepEqual(await fetchProjects(token), expired)
  assert.deepEqual(await createProject(token, fields), expired)
  assert.deepEqual(await fetchProject(token, project.id), expired)
  assert.deepEqual(await updateProject(token, project, fields), expired)
  assert.deepEqual(await deleteProject(token, project.id), expired)
  assert.equal(await signOut(token), 'expired')
  assert.deepEqual(await fetchProject((await signIn(account)).token, project.id), { project })
})

test('outages preserve saved work and lost write responses never cause automatic retries', async (t) => {
  const network = setup(t)
  const token = await newSession()
  network.dropNextResponse = true
  assert.deepEqual(await createProject(token, fields), { error: 'unavailable' })
  const { projects } = await fetchProjects(token)
  assert.equal(projects.length, 1)
  const { id } = projects[0]
  network.offline = true
  assert.equal(await checkHealth(), false)
  assert.equal(await signIn(account), 'unavailable')
  assert.deepEqual(await fetchProjects(token), { error: 'unavailable' })
  assert.deepEqual(await deleteProject(token, id), { error: 'unavailable' })
  assert.equal(await signOut(token), 'unconfirmed')
  network.offline = false
  assert.equal(await checkHealth(), true)
  const next = await signIn(account)
  assert.deepEqual(await fetchProjects(next.token), { projects })
  assert.equal(network.requests.filter(([method]) => method === 'DELETE').length, 1)
})

test('a lost registration response can be resolved by signing in without registering twice', async (t) => {
  const network = setup(t)
  network.dropNextResponse = true
  assert.equal(await registerAccount(account), 'unconfirmed')
  assert.equal((await signIn(account)).user.email, account.email)
  assert.deepEqual(network.requests, [
    ['POST', '/api/auth/register'],
    ['POST', '/api/auth/login'],
  ])
})

test('pagination keeps newest-first order and cancellation stops the next request', async (t) => {
  const network = setup(t)
  const token = await newSession()
  for (let i = 1; i <= 21; i++) {
    network.now++
    await createProject(token, { ...fields, name: 'Item ' + i })
  }
  const controller = new globalThis.AbortController()
  const { projects } = await fetchProjects(token, controller.signal)
  assert.equal(projects.length, 21)
  assert.equal(projects[0].name, 'Item 21')
  assert.equal(projects[20].name, 'Item 1')
  assert.ok(projects.every((row) => !('requirements' in row) && !('ownerId' in row)))
  controller.abort()
  assert.deepEqual(await fetchProjects(token, controller.signal), { error: 'unavailable' })
  assert.equal(network.requests.filter(([method]) => method === 'GET').length, 2)
})
