import assert from 'node:assert/strict'
import test from 'node:test'
import { URL } from 'node:url'
import mongoose from 'mongoose'
import { atlasOptions, safeMessage } from '../src/atlas.js'
import { modelsFor } from '../src/models.js'
import { advance, logEntry, newJob } from '../src/jobs.js'
import { createMongoStore } from '../src/mongo-store.js'
import { createMemoryStore } from '../src/store.js'

test('Atlas configuration fixes the database, enforces TLS and rejects unsafe overrides', () => {
  // Exercise credential encoding without storing a credential-bearing URI in source.
  const fixture = new URL('mongodb+srv://cluster.example.mongodb.net/')
  fixture.username = 'example'
  fixture.password = 'encoded@value'
  const uri = fixture.href
  assert.equal(fixture.password, 'encoded%40value')
  assert.equal(
    atlasOptions(uri + '?retryWrites=true&w=majority&appName=AutoCode', 'development').dbName,
    'autocode_dev',
  )
  const options = atlasOptions(uri, 'test')
  assert.equal(options.dbName, 'autocode_test')
  assert.equal(options.tls, true)
  assert.throws(() => atlasOptions(uri, 'production'))
  for (const invalid of [
    undefined,
    '',
    uri + 'autocode_dev',
    uri + '?tls=false',
    uri + '?dbName=other',
    uri.replace('encoded%40value', '<db_password>'),
    uri.replace('mongodb.net', 'example.com'),
  ])
    assert.throws(
      () => atlasOptions(invalid, 'test'),
      (err) => !err.message.includes('encoded%40value'),
    )
  for (const code of [18, 8000, 13, 11000, 'ENOTFOUND', 'other'])
    assert.doesNotMatch(
      safeMessage({ code, message: uri }),
      /encoded(?:%40|@)value|mongodb\.net|example:/,
    )
})

test('Atlas startup distinguishes TLS alerts without printing private driver details', () => {
  const error = { name: 'MongooseServerSelectionError' }
  assert.match(safeMessage(error), /Atlas is unreachable/)
  const servers = new Map()
  error.reason = { servers }
  servers.set('first', { error: null })
  servers.set('private-host', {
    error: { message: 'private-message', cause: { code: 'ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR' } },
  })
  const message = safeMessage(error)
  assert.match(message, /TLS handshake failed before login/)
  assert.match(message, /IP Access List/)
  assert.doesNotMatch(message, /private-host|private-message/)
  assert.match(safeMessage({ code: 18 }), /rejected authentication/)
})

test('MongoDB updates filter by owner and revision and only send editable fields', async (t) => {
  const connection = mongoose.createConnection()
  t.after(() => connection.destroy())
  const models = modelsFor(connection)
  const store = createMongoStore(connection, models)
  let calls = 0
  models.projects.collection.findOneAndUpdate = async (where, update) => {
    calls++
    assert.deepEqual(where, { id: 'project', ownerId: 'owner', revision: 2 })
    assert.deepEqual(update.$inc, { revision: 1 })
    assert.equal(update.$set.name, 'Changed')
    assert.deepEqual(Object.keys(update.$set).sort(), ['name', 'updatedAt'])
    return { id: 'project', ownerId: 'owner', name: 'Changed', revision: 3 }
  }
  await assert.rejects(store.updateProject('owner', 'project', 2, { ownerId: 'other' }), {
    code: 'INVALID_INPUT',
  })
  const updated = await store.updateProject('owner', 'project', 2, { name: ' Changed ' })
  assert.equal(updated.revision, 3)
  assert.equal(calls, 1)
})

test('MongoDB login records keep password hashes and session digests private', async (t) => {
  const connection = mongoose.createConnection()
  t.after(() => connection.destroy())
  const models = modelsFor(connection)
  const store = createMongoStore(connection, models)
  let saved, session
  models.users.collection.insertOne = async (row) => {
    if (saved)
      throw Object.assign(new Error('Duplicate'), { code: 11000, keyPattern: { email: 1 } })
    saved = row
    return { acknowledged: true, insertedId: row._id }
  }
  models.users.collection.findOne = async () => saved
  models.sessions.collection.insertOne = async (row) => {
    session = row
    return { acknowledged: true, insertedId: row._id }
  }
  const input = { name: 'Test', email: 'test@example.test', password: 'synthetic-only' }
  const user = await store.register(input)
  assert.equal(saved.password, undefined)
  assert.ok(saved.passwordHash && !saved.passwordHash.includes(input.password))
  assert.deepEqual(Object.keys(user).sort(), ['email', 'id', 'name'])
  await assert.rejects(store.register(input), { code: 'DUPLICATE_EMAIL' })
  assert.deepEqual(await store.authenticate(input), user)
  const token = await store.createSession(user.id)
  assert.ok(!JSON.stringify(session).includes(token))
  assert.equal(session.userId, user.id)
  assert.ok(session.expiresAt.getTime() > Date.now())
})

test('MongoDB adapter covers the memory interface and defines isolation and uniqueness indexes', async (t) => {
  const connection = mongoose.createConnection()
  t.after(() => connection.destroy())
  const models = modelsFor(connection)
  const store = createMongoStore(connection, models)
  assert.deepEqual(Object.keys(store).sort(), Object.keys(createMemoryStore()).sort())
  for (const [model, keys] of [
    ['users', { email: 1 }],
    ['sessions', { digest: 1 }],
    ['jobs', { projectId: 1, retryOf: 1, key: 1 }],
    ['logs', { jobId: 1, sequence: 1 }],
    ['files', { jobId: 1, path: 1 }],
  ]) {
    const match = models[model].schema
      .indexes()
      .find(([index]) => JSON.stringify(index) === JSON.stringify(keys))
    assert.equal(match?.[1].unique, true, model)
  }
  assert.ok(
    models.projects.schema.indexes().some(([keys]) => keys.ownerId === 1 && keys.createdAt === -1),
  )
  assert.ok(
    models.sessions.schema
      .indexes()
      .some(([keys, options]) => keys.expiresAt === 1 && options.expireAfterSeconds === 0),
  )
  assert.equal(models.users.schema.path('passwordHash').options.select, false)
  await assert.rejects(
    new models.files({ jobId: 'a', path: 'file', size: -1, checksum: 'short' }).validate(),
  )
  assert.throws(() => new models.users({ password: 'forbidden' }), /strict mode/)
  assert.equal(connection.readyState, 0)
})

test('stored job snapshots and sequence records retain the domain format', async (t) => {
  const connection = mongoose.createConnection()
  t.after(() => connection.destroy())
  const { projects, jobs, logs } = modelsFor(connection)
  const time = new Date().toISOString()
  const project = {
    id: 'project',
    name: 'Application',
    requirements: 'Manage lists',
    ownerId: 'owner',
    platform: 'web',
    revision: 1,
    status: 'draft',
    latestJobId: null,
    createdAt: time,
    updatedAt: time,
  }
  await new projects(project).validate()
  const job = newJob(project, null, time)
  const next = advance(job, 1, 'analyzing', {}, time)
  for (const [Model, data] of [
    [jobs, { ...job, key: 'first' }],
    [jobs, { ...next, key: 'first' }],
    [logs, logEntry(next)],
  ]) {
    const doc = new Model(data)
    await doc.validate()
    const record = doc.toObject()
    delete record._id
    assert.deepEqual(record, data)
  }
  const failed = advance(next, 2, 'failed', {}, time)
  await new jobs({ ...failed, key: 'first' }).validate()
})
