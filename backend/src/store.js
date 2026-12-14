import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { ApiError, check, projectFields } from './validation.js'
import { advance, conflict, finished, logEntry, manifest, newJob, summary } from './jobs.js'

const derive = promisify(scrypt)
const digest = (value) => createHash('sha256').update(value).digest('hex')
const publicUser = ({ id, name, email }) => ({ id, name, email })
const missing = () => {
  throw new ApiError(404, 'NOT_FOUND', 'Resource not found.')
}
const stale = () => conflict('STALE_REVISION', 'Project revision changed.')

function paginate(rows, { cursor, limit }, key) {
  const start = cursor === undefined ? 0 : rows.findIndex((row) => key(row) === cursor) + 1
  check(cursor === undefined || start > 0, 'Invalid cursor.')
  const items = rows.slice(start, start + limit)
  return {
    items: structuredClone(items),
    next_cursor: start + limit < rows.length ? key(items.at(-1)) : null,
  }
}

/**
 * Storage records use UUIDs and ISO timestamps, except for session expiry in milliseconds.
 * @typedef {{id:string, name:string, email:string, passwordHash:string, createdAt:string}} User
 * @typedef {{userId:string, expiresAt:number}} Session
 * @typedef {{name:string, requirements:string, platform:'web'|'mobile'}} ProjectInput
 * @typedef {ProjectInput & {id:string, ownerId:string, revision:number, status:string,
 *   latestJobId:string|null, createdAt:string, updatedAt:string}} Project
 * @typedef {{id:string, projectId:string, ownerId:string, revision:number, input:ProjectInput,
 *   retryOf:string|null, status:string, stage:string, version:number, attempts:number,
 *   failures:string[], result:{passed:number,total:number}|null, error:string|null,
 *   createdAt:string, updatedAt:string}} GenerationJob
 * @typedef {{jobId:string, path:string, size:number, checksum:string}} GeneratedFile
 * @typedef {{jobId:string, sequence:number, stage:string, timestamp:string,
 *   severity:'info'|'error', message:string}} ExecutionLog
 */

// Route handlers await the adapter so a durable implementation can replace it.
export function createMemoryStore({ clock = Date.now } = {}) {
  /** @type {Map<string,User>} */
  const users = new Map()
  /** @type {Map<string,Session>} */
  const sessions = new Map()
  /** @type {Map<string,Project>} */
  const projects = new Map()
  /** @type {Map<string,GenerationJob>} */
  const jobs = new Map()
  /** @type {Map<string,GeneratedFile[]>} */
  const files = new Map()
  /** @type {Map<string,ExecutionLog[]>} */
  const logs = new Map()
  const emails = new Map()
  const submissions = new Map()
  const timestamp = () => new Date(clock()).toISOString()

  function owned(collection, ownerId, id) {
    const item = collection.get(id)
    if (!item || item.ownerId !== ownerId) missing()
    return item
  }

  function saveJob(job) {
    jobs.set(job.id, job)
    const project = projects.get(job.projectId)
    project.latestJobId = job.id
    project.status = job.status
    project.updatedAt = job.updatedAt
    logs.get(job.id).push(logEntry(job))
    return summary(job)
  }

  function enqueue(project, { key, revision }, original = null) {
    const operation = original?.id ?? 'generate'
    const scope = [project.id, operation, key].join(':')
    const previous = jobs.get(submissions.get(scope))
    if (previous) {
      if (previous.revision !== revision)
        conflict('KEY_REUSED', 'Key already used for a different revision.')
      return summary(previous)
    }
    if (project.revision !== revision) stale()
    if (project.platform !== 'web')
      throw new ApiError(422, 'UNSUPPORTED_PLATFORM', 'Mobile generation is unavailable.')
    if (original && (original.status !== 'failed' || original.id !== project.latestJobId))
      conflict('NOT_RETRYABLE', 'Only the latest failed job can be retried.')
    if (project.latestJobId && !finished(jobs.get(project.latestJobId)))
      conflict('ACTIVE_JOB', 'A job is already active.')
    const job = newJob(project, original?.id ?? null, timestamp())
    submissions.set(scope, job.id)
    logs.set(job.id, [])
    return saveJob(job)
  }

  return {
    async register({ name, email, password }) {
      const salt = randomBytes(16)
      const hash = await derive(password, salt, 32)
      // Keep the uniqueness check and insert together after the asynchronous hash.
      if (emails.has(email))
        conflict('DUPLICATE_EMAIL', 'An account with that email already exists.')
      const user = {
        id: randomUUID(),
        name,
        email,
        passwordHash: salt.toString('hex') + ':' + hash.toString('hex'),
        createdAt: timestamp(),
      }
      users.set(user.id, user)
      emails.set(email, user.id)
      return publicUser(user)
    },
    async authenticate({ email, password }) {
      const user = users.get(emails.get(email))
      const [salt, hash] = user?.passwordHash.split(':') ?? []
      const actual = await derive(password, salt ? Buffer.from(salt, 'hex') : randomBytes(16), 32)
      return user && timingSafeEqual(actual, Buffer.from(hash, 'hex')) ? publicUser(user) : null
    },
    createSession(userId) {
      const token = randomBytes(24).toString('base64url')
      sessions.set(digest(token), { userId, expiresAt: clock() + 3600000 })
      return token
    },
    userForToken(token) {
      const key = digest(token)
      const session = sessions.get(key)
      if (!session || clock() >= session.expiresAt) {
        sessions.delete(key)
        return null
      }
      return publicUser(users.get(session.userId))
    },
    deleteSession(token) {
      sessions.delete(digest(token))
    },

    createProject(ownerId, input) {
      const now = timestamp()
      const project = {
        id: randomUUID(),
        ownerId,
        ...projectFields(input),
        revision: 1,
        status: 'draft',
        latestJobId: null,
        createdAt: now,
        updatedAt: now,
      }
      projects.set(project.id, project)
      return structuredClone(project)
    },
    listProjects(ownerId, page) {
      const rows = [...projects.values()]
        .filter((p) => p.ownerId === ownerId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
        .map(({ id, name, platform, status, latestJobId, revision, createdAt, updatedAt }) => ({
          id,
          name,
          platform,
          status,
          latestJobId,
          revision,
          createdAt,
          updatedAt,
        }))
      return paginate(rows, page, (row) => row.id)
    },
    getProject(ownerId, id) {
      return structuredClone(owned(projects, ownerId, id))
    },
    updateProject(ownerId, id, revision, changes) {
      const project = owned(projects, ownerId, id)
      if (project.revision !== revision) stale()
      const { name, requirements, platform } = project
      const next = projectFields({ name, requirements, platform, ...changes })
      Object.assign(project, next, { revision: revision + 1, updatedAt: timestamp() })
      return structuredClone(project)
    },
    deleteProject(ownerId, id) {
      const project = owned(projects, ownerId, id)
      if (project.latestJobId && !finished(jobs.get(project.latestJobId)))
        conflict('ACTIVE_JOB', 'Cannot remove an active project.')
      for (const [jobId, job] of jobs) {
        if (job.projectId !== id) continue
        jobs.delete(jobId)
        files.delete(jobId)
        logs.delete(jobId)
      }
      for (const key of submissions.keys()) if (key.startsWith(id + ':')) submissions.delete(key)
      projects.delete(id)
    },
    createJob(ownerId, id, input) {
      return enqueue(owned(projects, ownerId, id), input)
    },
    retryJob(ownerId, id, { key }) {
      const original = owned(jobs, ownerId, id)
      return enqueue(
        owned(projects, ownerId, original.projectId),
        { key, revision: original.revision },
        original,
      )
    },
    getJob(ownerId, id, page) {
      const job = owned(jobs, ownerId, id)
      return {
        ...summary(job),
        logs: paginate(logs.get(id), page, (row) => id + ':' + row.sequence),
      }
    },
    getFiles(ownerId, projectId, id) {
      owned(projects, ownerId, projectId)
      const job = owned(jobs, ownerId, id)
      if (job.projectId !== projectId) missing()
      if (job.status !== 'succeeded' || !files.has(id))
        conflict('UNAVAILABLE', 'Files are unavailable.')
      return structuredClone(files.get(id))
    },
    transitionJob(id, version, target, evidence = {}) {
      const job = jobs.get(id)
      if (!job) missing()
      const next = advance(job, version, target, evidence, timestamp())
      if (target === 'building') files.set(id, manifest(evidence.files, id))
      return saveJob(next)
    },
    expireJobs(timeoutMs) {
      check(Number.isSafeInteger(timeoutMs) && timeoutMs > 0)
      for (const job of jobs.values()) {
        if (!finished(job) && clock() - Date.parse(job.updatedAt) >= timeoutMs)
          saveJob(advance(job, job.version, 'failed', { code: 'TIMEOUT' }, timestamp()))
      }
    },
  }
}
