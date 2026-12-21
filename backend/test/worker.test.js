import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { mkdtemp, realpath, rm, writeFile, unlink, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import { renderProject } from '../src/generator/index.js'
import { inventory, writeProject } from '../src/generator/workspace.js'
import { isolationPreflight, selectProject, verifyManifest } from '../src/worker/isolation.js'
import { containerArgs, evidence, execute, preflight } from '../src/worker/docker.js'
import request from '../../shared/examples/web.request.json' with { type: 'json' }
import success from '../../shared/examples/web.success.json' with { type: 'json' }

const image = 'sha256:' + 'c'.repeat(64)
const output = 'syntax:ok\nbuild:ok\ntest:ok\nintegration:ok\n'

test('engine readiness and a missing local image are separate decisions', () => {
  assert.equal(isolationPreflight({ network: 'host' }).code, 'NETWORK_MUST_BE_DISABLED')
  assert.equal(isolationPreflight({ runtime: 'host' }).code, 'ISOLATION_REQUIRED')
  assert.equal(preflight(() => null).code, 'DOCKER_UNAVAILABLE')
  assert.equal(preflight(() => 'windows amd64 29.1.0').code, 'UNSUPPORTED_ENGINE')
  const check = (args) => (args[0] === 'version' ? 'linux amd64 29.1.0' : null)
  assert.equal(preflight(check).code, 'WORKER_IMAGE_MISSING')
  assert.equal(preflight((args) => check(args) ?? image).image, image)
})

test('worker uses a fixed entry point, no host mounts and no implicit pulls', () => {
  const name = 'autocode8-' + randomUUID()
  const args = containerArgs(image, name, 'sample')
  for (const flag of [
    '--pull=never',
    '--network=autocode8-net',
    '--user=1000:1000',
    '--cap-drop=ALL',
    '--security-opt=no-new-privileges',
    '--read-only',
    '--pids-limit=96',
    '--cpus=1',
    '--memory=512m',
    '--memory-swap=512m',
    '--log-driver=none',
  ])
    assert.ok(args.includes(flag), flag)
  assert.deepEqual(args.slice(-3), [image, '/opt/worker/sandbox.mjs', 'sample'])
  assert.doesNotMatch(args.join(' '), /--privileged|--mount|--volume|--publish|--env-file/)
  assert.throws(() => containerArgs('other:latest', name, 'sample'))
  assert.throws(() => containerArgs(image, name, 'npm install'))
  assert.throws(() => containerArgs(image, '--privileged', 'sample'))
})

async function sample(t) {
  const base = await mkdtemp(join(await realpath(tmpdir()), 'autocode-worker-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const files = await renderProject(request, success)
  const { project } = await writeProject(base, randomUUID(), files, 'mock')
  return { project, files }
}

test('only exact reviewed bytes pass, even if the manifest is rewritten', async (t) => {
  const { project, files } = await sample(t)
  assert.deepEqual((await verifyManifest(project)).sources, files)
  await assert.rejects(selectProject('../project'))
  const path = 'backend/package.json'
  files[path] = '{"scripts":{"test":"unexpected"}}'
  await writeFile(join(project, path), files[path])
  await assert.rejects(verifyManifest(project), /INVALID_WORKSPACE/)
  await writeFile(
    join(project, '..', 'manifest.json'),
    JSON.stringify({
      provider: 'mock',
      status: 'unvalidated',
      files: inventory(files),
    }),
  )
  await assert.rejects(verifyManifest(project), /INVALID_WORKSPACE/)
})

test('extra files and redirected directories cannot enter the worker', async (t) => {
  const { project } = await sample(t)
  const extra = join(project, '.env')
  await writeFile(extra, 'excluded')
  await assert.rejects(verifyManifest(project), /INVALID_WORKSPACE/)
  await unlink(extra)
  const link = join(project, 'redirect')
  await symlink(join(project, 'backend'), link, 'junction')
  try {
    await assert.rejects(verifyManifest(project), /INVALID_WORKSPACE/)
  } finally {
    await unlink(link)
  }
})

test('a zero exit without independent evidence, extra output or failed cleanup cannot pass', () => {
  assert.equal(evidence(output, 0, null, true).status, 'passed')
  assert.equal(evidence('syntax:ok\nbuild:failed', 1, null, true).code, 'BUILD_FAILED')
  for (const raw of ['build:ok', '', output + 'private data']) {
    const result = evidence(raw, 0, null, true)
    assert.equal(result.status, 'failed')
    assert.doesNotMatch(JSON.stringify(result), /private data/)
  }
  assert.equal(evidence(output, 1, null, true).status, 'failed')
  assert.equal(evidence(output, 0, null, false).code, 'CLEANUP_UNCONFIRMED')
})

test('simulated worker timeout and cancellation stop the client and request cleanup once', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const code of ['TIMEOUT', 'CANCELLED']) {
    const signal = new globalThis.AbortController()
    const child = new EventEmitter()
    child.stdin = new PassThrough()
    child.stdout = new PassThrough()
    child.kill = () => child.emit('close', null)
    let removals = 0
    const running = execute({ image, mongoImage: image }, {}, 'sample', signal.signal, {
      spawn: () => child,
      ensureNetwork: () => true,
      startMongo: () => true,
      cleanup(name) {
        assert.match(name, /^autocode8-/)
        removals++
        return true
      },
    })
    if (code === 'TIMEOUT') t.mock.timers.tick(120000)
    else signal.abort()
    assert.equal((await running).code, code)
    assert.equal(removals, 1)
  }
})
