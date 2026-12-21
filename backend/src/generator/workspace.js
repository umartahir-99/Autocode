import { createHash } from 'node:crypto'
import { lstat, mkdir, writeFile } from 'node:fs/promises'
import { join, parse, resolve, sep } from 'node:path'
import { manifest } from '../jobs.js'
import { check } from '../validation.js'

export function inventory(files) {
  const entries = Object.keys(files)
    .sort()
    .map((path) => {
      const source = files[path]
      check(typeof source === 'string' && source.length > 0, 'Empty source.')
      return {
        path,
        size: Buffer.byteLength(source),
        checksum: createHash('sha256').update(source).digest('hex'),
      }
    })
  manifest(entries, 'pending')
  const names = new Set(entries.map(({ path }) => path.toLowerCase()))
  for (const name of names) {
    const parts = name.split('/')
    while (parts.length > 1) {
      parts.pop()
      check(!names.has(parts.join('/')), 'Conflicting file and directory.')
    }
  }
  return entries
}

async function directory(path, create = false) {
  if (create) {
    try {
      await mkdir(path, { mode: 0o700 })
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
  }
  const info = await lstat(path)
  check(info.isDirectory() && !info.isSymbolicLink(), 'Unsafe workspace directory.')
}

// The existing base comes from the generator, never from a prompt.
export async function writeProject(base, jobId, sources, provider) {
  check(typeof jobId === 'string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(jobId))
  const files = { ...sources }
  const entries = inventory(files)
  const absolute = resolve(base)
  let root = parse(absolute).root
  for (const segment of absolute.slice(root.length).split(sep).filter(Boolean)) {
    root = join(root, segment)
    await directory(root)
  }
  for (const segment of ['workspace', 'generated']) {
    root = join(root, segment)
    await directory(root, true)
  }
  const job = join(root, jobId)
  // Reserve the ID exclusively, including after an interrupted attempt.
  await mkdir(job, { mode: 0o700 })
  const project = join(job, 'project')
  await mkdir(project, { mode: 0o700 })
  const options = { flag: 'wx', mode: 0o600 }
  for (const { path } of entries) {
    let parent = project
    await directory(job)
    await directory(project)
    for (const segment of path.split('/').slice(0, -1)) {
      parent = join(parent, segment)
      await directory(parent, true)
    }
    await writeFile(join(project, path), files[path], options)
  }
  // A job without this final file is incomplete.
  const record = { provider, status: 'unvalidated', files: entries }
  await writeFile(join(job, 'manifest.json'), JSON.stringify(record, null, 2) + '\n', options)
  return { jobId, project, ...record }
}
