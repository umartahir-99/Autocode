import assert from 'node:assert/strict'
import console from 'node:console'
import { randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import { apiClient } from './client.js'
import { AtlasError, openAtlas, safeMessage } from '../src/atlas.js'

const input = { name: 'Persistence check', requirements: 'Verify saved tasks', platform: 'web' }
const file = { path: 'src/index.js', size: 12, checksum: 'b'.repeat(64) }

async function seed(db, run) {
  const send = apiClient(db.app)
  const { user, token } = await send('POST', '/auth/register', 201, null, run.account)
  const other = await send('POST', '/auth/register', 201, null, run.other)
  await send('POST', '/auth/register', 409, null, {
    ...run.account,
    email: run.account.email.toUpperCase(),
  })
  const login = { email: user.email, password: run.account.password }
  await send('POST', '/auth/login', 401, null, { ...login, password: 'wrong-test-password' })
  const signedIn = await send('POST', '/auth/login', 200, null, login)
  await send('POST', '/auth/logout', 204, signedIn.token)
  await send('GET', '/auth/me', 401, signedIn.token)
  const saved = await db.models.users.findOne({ id: user.id }).select('+passwordHash').lean()
  assert.ok(saved.passwordHash && !saved.passwordHash.includes(login.password))
  const project = await send('POST', '/projects', 201, token, input)
  const path = '/projects/' + project.id
  const updated = await send('PATCH', path, 200, token, { revision: 1, name: 'Saved project' })
  assert.equal(updated.revision, 2)
  await send('PATCH', path, 409, token, { revision: 1, name: 'Old edit' })
  await send('GET', path, 404, other.token)
  await send('DELETE', path, 404, other.token)
  assert.equal((await send('GET', '/projects', 200, other.token)).items.length, 0)
  const queue = () => send('POST', path + '/generate', 202, token, { revision: 2 }, 'first')
  const [job, duplicate] = await Promise.all([queue(), queue()])
  assert.equal(duplicate.id, job.id)
  await send('DELETE', path, 409, token)
  await db.store.transitionJob(job.id, 1, 'failed')
  const retry = '/jobs/' + job.id + '/retry'
  const next = await send('POST', retry, 202, token, {}, 'retry')
  assert.equal(next.retryOf, job.id)
  await db.store.transitionJob(next.id, 1, 'analyzing')
  await db.store.transitionJob(next.id, 2, 'generating')
  await db.store.transitionJob(next.id, 3, 'building', { files: [file] })
  await db.store.transitionJob(next.id, 4, 'testing', { buildPassed: true })
  await db.store.transitionJob(next.id, 5, 'succeeded', { total: 2, passed: 2 })
  return { token, otherToken: other.token, path, jobId: next.id }
}

async function verify(db, { token, otherToken, path, jobId }) {
  const send = apiClient(db.app)
  const url = '/jobs/' + jobId
  const files = path + '/files?jobId=' + jobId
  const project = await send('GET', path, 200, token)
  assert.equal(project.name, 'Saved project')
  assert.equal(project.latestJobId, jobId)
  assert.equal(project.status, 'succeeded')
  const job = await send('GET', url, 200, token)
  assert.deepEqual(
    job.logs.items.map((row) => row.sequence),
    [1, 2, 3, 4, 5, 6],
  )
  assert.deepEqual(job.result, { passed: 2, total: 2 })
  assert.deepEqual(await send('GET', files, 200, token), [{ ...file, jobId }])
  await send('GET', files, 404, otherToken)
  await send('GET', url, 404, otherToken)
  await send('DELETE', path, 204, token)
  await send('GET', path, 404, token)
  await send('GET', url, 404, token)
  assert.equal(await db.models.logs.countDocuments({ jobId }), 0)
  assert.equal(await db.models.files.countDocuments({ jobId }), 0)
}

// Select only accounts with this invocation's random email addresses and their descendants.
async function cleanup(db, run) {
  assert.equal(db.dbName, 'autocode_test')
  const { users, sessions, projects, jobs, logs, files } = db.models
  const userIds = await users.distinct('id', {
    email: { $in: [run.account.email, run.other.email] },
  })
  const owned = { ownerId: { $in: userIds } }
  const jobIds = await jobs.distinct('id', owned)
  await files.deleteMany({ jobId: { $in: jobIds } })
  await logs.deleteMany({ jobId: { $in: jobIds } })
  await jobs.deleteMany(owned)
  await projects.deleteMany(owned)
  await sessions.deleteMany({ userId: { $in: userIds } })
  await users.deleteMany({ id: { $in: userIds } })
  assert.equal(await users.countDocuments({ id: { $in: userIds } }), 0)
}

async function runCheck() {
  if (process.argv[2] === 'verify') {
    const data = JSON.parse(readFileSync(0, 'utf8'))
    const db = await openAtlas('test')
    try {
      await verify(db, data)
    } finally {
      await db.close()
    }
    return
  }
  const account = () => ({
    name: 'Test user',
    email: randomUUID() + '@example.test',
    password: randomUUID(),
  })
  const run = { account: account(), other: account() }
  let db = await openAtlas('test')
  try {
    assert.equal(db.dbName, 'autocode_test')
    const data = await seed(db, run)
    console.log(
      'PASS authentication, ownership, revisions, duplicate submission and job transitions',
    )
    await db.close()
    db = null
    const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'verify'], {
      input: JSON.stringify(data),
      timeout: 90000,
      windowsHide: true,
      stdio: ['pipe', 'inherit', 'inherit'],
    })
    assert.equal(child.status, 0)
    console.log('PASS fresh process, session, project, job, logs, files and deletion')
  } finally {
    db ??= await openAtlas('test')
    try {
      await cleanup(db, run)
      console.log('PASS scoped cleanup')
    } finally {
      await db.close()
    }
  }
}

runCheck().catch((error) => {
  if (error.code === 'ERR_ASSERTION')
    console.error(
      'Persistence assertion failed at',
      error.stack.match(/persistence\.js:\d+:\d+/)?.[0],
    )
  else console.error(error instanceof AtlasError ? error.message : safeMessage(error))
  process.exitCode = 1
})
