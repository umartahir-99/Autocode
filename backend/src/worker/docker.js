import { spawn } from 'node:child_process'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import timers from 'node:timers'
import {
  engine,
  isolationPreflight,
  limits,
  probe,
  selectProject,
  verifyManifest,
} from './isolation.js'

const scenarios = new Set(['sample', 'broken', 'stall'])
const imagePattern = /^sha256:[a-f0-9]{64}$/
const imageTag = 'autocode-phase8:local'
const mongoTag = 'mongo:7.0.14'
const networkName = 'autocode8-net'
const stages = ['syntax', 'build', 'test', 'integration']

export function containerArgs(image, name, scenario) {
  if (
    !imagePattern.test(image) ||
    !/^autocode8-[a-f0-9-]{36}$/.test(name) ||
    !scenarios.has(scenario)
  )
    throw new Error('INVALID_WORKER_ARGUMENT')
  return [
    '--host',
    engine,
    'run',
    '--interactive',
    '--pull=never',
    '--name',
    name,
    '--label',
    'autocode.run=' + name,
    '--network=' + networkName,
    '--user=1000:1000',
    '--cap-drop=ALL',
    '--security-opt=no-new-privileges',
    '--read-only',
    '--pids-limit=96',
    '--cpus=' + limits.cpus,
    '--memory=' + limits.memoryMb + 'm',
    '--memory-swap=' + limits.memoryMb + 'm',
    '--log-driver=none',
    '--tmpfs',
    '/work:rw,nosuid,nodev,noexec,size=128m,uid=1000,gid=1000,mode=700',
    '--tmpfs',
    '/tmp:rw,nosuid,nodev,noexec,size=32m,mode=1777',
    '--workdir=/work',
    '--env=HOME=/tmp',
    '--env=AUTOCODE_MONGO_URI=mongodb://mongo:27017/autocode_worker',
    ...['http_proxy', 'https_proxy', 'all_proxy', 'ftp_proxy', 'no_proxy'].flatMap((key) => [
      '--env=' + key + '=',
      '--env=' + key.toUpperCase() + '=',
    ]),
    '--entrypoint=/usr/local/bin/node',
    image,
    '/opt/worker/sandbox.mjs',
    scenario,
  ]
}

export function preflight(check = probe) {
  const docker = isolationPreflight({}, check)
  if (docker.status !== 'ready') return docker
  const image = check(['image', 'inspect', '--format', '{{.Id}}', imageTag])
  if (!imagePattern.test(image))
    return { ...docker, status: 'blocked', code: 'WORKER_IMAGE_MISSING' }
  const mongoImage = check(['image', 'inspect', '--format', '{{.Id}}', mongoTag])
  if (!imagePattern.test(mongoImage))
    return { ...docker, status: 'blocked', code: 'MONGO_IMAGE_MISSING', image }
  return { ...docker, image, mongoImage }
}

// Select only the one container carrying this run's unpredictable label.
function cleanup(name) {
  const find = ['ps', '-aq', '--no-trunc', '--filter', 'label=autocode.run=' + name]
  const id = probe(find)
  if (id === null) return false
  const ids = id.split(/\s+/).filter(Boolean)
  if (ids.some((value) => !/^[a-f0-9]{64}$/.test(value))) return false
  for (const value of ids) probe(['rm', '--force', '--volumes', value])
  return probe(find) === ''
}

function dockerRun(args) {
  const result = spawnSync('docker', ['--host', engine, ...args], {
    windowsHide: true,
    encoding: 'utf8',
    timeout: 30000,
  })
  return result.status === 0 ? result.stdout.trim() : null
}

function ensureNetwork() {
  const existing = probe(['network', 'inspect', networkName])
  if (existing) return true
  return Boolean(dockerRun(['network', 'create', '--internal', '--label', 'autocode.phase=8', networkName]))
}

function startMongo(image, name) {
  const result = dockerRun([
    'run', '-d', '--pull=never', '--name', name + '-mongo',
    '--label', 'autocode.run=' + name,
    '--network', networkName, '--network-alias', 'mongo',
    '--cap-drop=ALL', '--security-opt=no-new-privileges', '--pids-limit=96',
    '--cpus=.5', '--memory=256m', '--memory-swap=256m', '--log-driver=none',
    '--tmpfs', '/data/db:rw,nosuid,nodev,noexec,size=192m',
    '--tmpfs', '/tmp:rw,nosuid,nodev,noexec,size=32m,mode=1777',
    image, '--bind_ip_all',
  ])
  return Boolean(result)
}

export function evidence(output, exitCode, stopped, cleaned) {
  // Never relay raw subprocess text, paths, exception messages or request bodies.
  const lines = output.trim().split('\n')
  const passed = []
  for (const stage of stages) {
    if (lines[passed.length] !== stage + ':ok') break
    passed.push(stage)
  }
  const result = { passed, exitCode, cleaned }
  if (!cleaned) return { ...result, status: 'blocked', code: 'CLEANUP_UNCONFIRMED' }
  if (stopped) return { ...result, status: 'failed', code: stopped }
  if (exitCode === 0 && passed.length === stages.length && lines.length === stages.length)
    return { ...result, status: 'passed' }
  const failed = stages[passed.length]
  const code =
    failed && lines[passed.length] === failed + ':failed' && exitCode === 1
      ? failed.toUpperCase() + '_FAILED'
      : 'WORKER_FAILED'
  return { ...result, status: 'failed', code }
}

export async function execute(runtime, sources, scenario, signal, tools = { spawn, cleanup, ensureNetwork, startMongo }) {
  const { image, mongoImage } = runtime
  const name = 'autocode8-' + randomUUID()
  const args = containerArgs(image, name, scenario)
  if (signal?.aborted) return evidence('', null, 'CANCELLED', true)
  if (!tools.ensureNetwork() || !tools.startMongo(mongoImage, name)) {
    tools.cleanup(name)
    return evidence('', 1, 'MONGO_START_FAILED', true)
  }
  const child = tools.spawn('docker', args, {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore'],
  })
  let stopped
  let output = ''
  const stop = (reason) => {
    stopped ??= reason
    child.kill('SIGKILL')
  }
  const cancel = () => stop('CANCELLED')
  signal?.addEventListener('abort', cancel, { once: true })
  const timer = timers.setTimeout(
    () => stop('TIMEOUT'),
    scenario === 'stall' ? 5000 : limits.timeoutMs,
  )
  let exitCode
  let cleaned
  try {
    child.stdout.on('data', (data) => {
      if (output.length + data.length > 1024) stop('OUTPUT_LIMIT')
      else output += data.toString()
    })
    const done = new Promise((resolve) => {
      child.once('error', () => resolve(null))
      child.once('close', resolve)
    })
    child.stdin.on('error', () => {})
    child.stdin.end(JSON.stringify(sources))
    exitCode = await done
  } finally {
    timers.clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
    cleaned = tools.cleanup(name)
  }
  return evidence(output, exitCode, stopped, cleaned)
}

export async function runSample(id, { scenario = 'sample', signal } = {}) {
  const project = await selectProject(id)
  const { sources } = await verifyManifest(project)
  const runtime = preflight()
  if (runtime.status !== 'ready') return runtime
  return execute(runtime, sources, scenario, signal)
}
