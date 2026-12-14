import assert from 'node:assert/strict'
import test from 'node:test'
import { createMemoryStore } from '../src/store.js'
import { advance, manifest, newJob } from '../src/jobs.js'

const input = { name: 'Project', platform: 'web', requirements: 'A list' }
const file = { path: 'src/index.js', size: 54, checksum: 'a'.repeat(64) }
const evidence = {
  files: [file],
  buildPassed: true,
  passed: 1,
  total: 1,
  supported: true,
  fingerprint: 'b'.repeat(64),
}

test('all state pairs follow the contract, including terminal states and correction rebuilds', () => {
  const allowed = {
    queued: ['analyzing', 'failed'],
    analyzing: ['generating', 'failed'],
    generating: ['building', 'failed'],
    building: ['testing', 'correcting', 'failed'],
    testing: ['correcting', 'succeeded', 'failed'],
    correcting: ['building', 'failed'],
    failed: [],
    succeeded: [],
  }
  for (const [status, targets] of Object.entries(allowed)) {
    const job = { ...newJob(input, null, 0), status }
    for (const target of [...Object.keys(allowed), 'unknown']) {
      const move = () => advance(job, 1, target, evidence, 1)
      if (targets.includes(target)) assert.equal(move().status, target)
      else assert.throws(move, { code: 'INVALID_TRANSITION' })
    }
  }
})

test('file metadata rejects unsafe paths, duplicate names, extra data and invalid sizes or hashes', () => {
  for (const path of [
    '../a',
    '/a',
    'C:/a',
    'src\\a',
    'src/./a',
    'src//a',
    'src/a.',
    'aux.txt',
    '.env',
    'config/.env.local',
    'x%2fy',
  ])
    assert.throws(() => manifest([{ ...file, path }], 'job'), { code: 'INVALID_INPUT' })
  for (const files of [
    [],
    [file, { ...file, path: 'src/INDEX.js' }],
    [{ ...file, size: -1 }],
    [{ ...file, checksum: 'short' }],
    [{ ...file, content: 'private' }],
  ])
    assert.throws(() => manifest(files, 'job'), { code: 'INVALID_INPUT' })
})

function queued(clock = Date.now) {
  const store = createMemoryStore({ clock })
  const project = store.createProject('owner', input)
  const job = store.createJob('owner', project.id, { key: 'first', revision: 1 })
  const read = () => store.getJob('owner', job.id, { limit: 20 })
  const move = (target, data = evidence) =>
    store.transitionJob(job.id, read().version, target, data)
  return { store, project, job, read, move }
}

test('stale claims and missing evidence do not change the job, failed builds never expose files', () => {
  const { store, job, project, move, read } = queued()
  move('analyzing')
  assert.throws(() => store.transitionJob(job.id, 1, 'generating'), { code: 'STALE_JOB' })
  move('generating')
  assert.throws(() => move('building', {}), { code: 'INVALID_INPUT' })
  assert.equal(read().status, 'generating')
  move('building')
  assert.throws(() => move('testing', {}), { code: 'BUILD_REQUIRED' })
  move('testing')
  for (const proof of [{}, { passed: 0, total: 0 }, { passed: 1, total: 2 }])
    assert.throws(() => move('succeeded', proof), { code: 'TESTS_REQUIRED' })
  move('failed', { code: 'secret example' })
  assert.doesNotMatch(JSON.stringify(read()), /secret example/)
  assert.throws(() => store.getFiles('owner', project.id, job.id), { code: 'UNAVAILABLE' })
})

test('unsupported, repeated and over-limit corrections fail closed', () => {
  for (const reason of ['UNSUPPORTED_FAILURE', 'REPEATED_FAILURE', 'CORRECTION_LIMIT']) {
    const { move } = queued()
    move('analyzing')
    move('generating')
    move('building')
    const attempts = reason === 'UNSUPPORTED_FAILURE' ? 0 : reason === 'REPEATED_FAILURE' ? 1 : 3
    for (let i = 0; i < attempts; i++) {
      const result = move('correcting', { supported: true, fingerprint: String(i).repeat(64) })
      assert.equal(result.attempts, i + 1)
      move('building')
    }
    const result = move('correcting', {
      supported: attempts > 0,
      fingerprint: attempts === 1 ? '0'.repeat(64) : 'f'.repeat(64),
    })
    assert.equal(result.status, 'failed')
    assert.equal(result.error, reason)
    assert.equal(result.attempts, attempts)
  }
})

test('timeouts are explicit, expired writes fail and a fresh adapter has no retained data', () => {
  let now = 0
  const { store, read, move } = queued(() => now)
  now = 50
  store.expireJobs(100)
  assert.equal(read().status, 'queued')
  move('analyzing')
  now = 150
  store.expireJobs(100)
  assert.equal(read().error, 'TIMEOUT')
  assert.throws(() => move('generating'), { code: 'INVALID_TRANSITION' })
  assert.equal(createMemoryStore().listProjects('owner', { limit: 20 }).items.length, 0)
})
