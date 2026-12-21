import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstat, readFile, readdir, realpath } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { URL, fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import snapshot from '../../test/generator.snapshot.json' with { type: 'json' }

export const generated = fileURLToPath(new URL('../../../workspace/generated', import.meta.url))
export const limits = Object.freeze({ timeoutMs: 120000, memoryMb: 512, cpus: 1 })
export const jobPattern = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
export const engine =
  process.platform === 'win32'
    ? 'npipe:////./pipe/dockerDesktopLinuxEngine'
    : 'unix:///var/run/docker.sock'

export function probe(args) {
  const result = spawnSync('docker', ['--host', engine, ...args], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 5000,
    maxBuffer: 65536,
  })
  return result.status === 0 && !result.error ? result.stdout.trim() : null
}

export function isolationPreflight({ runtime = 'docker', network = 'none' } = {}, check = probe) {
  if (runtime !== 'docker') return { status: 'blocked', code: 'ISOLATION_REQUIRED' }
  if (network !== 'none') return { status: 'blocked', code: 'NETWORK_MUST_BE_DISABLED' }
  const version = check([
    'version',
    '--format',
    '{{.Server.Os}} {{.Server.Arch}} {{.Server.Version}}',
  ])
  if (!version) return { status: 'blocked', code: 'DOCKER_UNAVAILABLE' }
  if (!/^linux amd64 [0-9.]+$/.test(version))
    return { status: 'blocked', code: 'UNSUPPORTED_ENGINE' }
  return { status: 'ready', runtime, network, version }
}

function requireValid(condition) {
  if (!condition) throw new Error('INVALID_WORKSPACE')
}

async function readRegular(path, limit) {
  const info = await lstat(path)
  requireValid(info.isFile() && info.nlink === 1 && info.size <= limit)
  return readFile(path)
}

// For the current closed profile, the reviewed snapshot is independent of the job's manifest.
// Only the bytes checked here are sent over stdin. Docker never mounts the source tree.
export async function verifyManifest(workspace) {
  const project = resolve(workspace)
  const job = dirname(project)
  requireValid(basename(project) === 'project' && jobPattern.test(basename(job)))
  requireValid((await realpath(project)) === project)
  const bytes = await readRegular(join(job, 'manifest.json'), 32768)
  const record = JSON.parse(bytes.toString('utf8'))
  requireValid(
    isDeepStrictEqual(record, { provider: 'mock', status: 'unvalidated', files: snapshot }),
  )
  const sources = {}
  async function visit(prefix) {
    const entries = await readdir(join(project, prefix), { withFileTypes: true })
    const expected = new Set(
      snapshot
        .filter((f) => f.path.startsWith(prefix))
        .map((f) => f.path.slice(prefix.length).split('/')[0]),
    )
    requireValid(entries.length === expected.size)
    for (const entry of entries) {
      requireValid(expected.has(entry.name) && !entry.isSymbolicLink())
      const path = prefix + entry.name
      const file = snapshot.find((item) => item.path === path)
      if (!file) {
        requireValid(entry.isDirectory())
        await visit(path + '/')
        continue
      }
      requireValid(entry.isFile())
      const data = await readRegular(join(project, path), file.size)
      requireValid(
        data.length === file.size &&
          createHash('sha256').update(data).digest('hex') === file.checksum,
      )
      sources[path] = data.toString('utf8')
    }
  }
  await visit('')
  requireValid(Object.keys(sources).length === snapshot.length)
  return { files: snapshot.length, provider: record.provider, sources }
}

export async function selectProject(id) {
  if (id === undefined) {
    const jobs = (await readdir(generated, { withFileTypes: true })).filter(
      (item) => item.isDirectory() && jobPattern.test(item.name),
    )
    const dated = await Promise.all(
      jobs.map(async ({ name }) => ({
        name,
        time: (await lstat(join(generated, name))).mtimeMs,
      })),
    )
    id = dated.sort((a, b) => b.time - a.time)[0]?.name
  }
  requireValid(typeof id === 'string' && jobPattern.test(id))
  return join(generated, id, 'project')
}
