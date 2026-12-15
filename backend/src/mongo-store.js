import { randomUUID, randomBytes } from 'node:crypto'
import {
  digest,
  publicUser,
  missing,
  stale,
  duplicateEmail,
  sessionLifetime,
  passwordHash,
  verifyUser,
  checkSubmission,
} from './domain.js'
import { check, projectFields } from './validation.js'
import { advance, conflict, finished, logEntry, manifest, newJob, summary } from './jobs.js'

const now = () => new Date().toISOString()
const pageOf = (rows, limit, cursor) => ({
  items: rows.slice(0, limit),
  next_cursor: rows.length > limit ? cursor(rows[limit - 1]) : null,
})
async function required(query) {
  const row = await query.select('-_id').lean()
  if (!row) missing()
  return row
}

export function createMongoStore(connection, { users, sessions, projects, jobs, files, logs }) {
  const transaction = (fn) =>
    connection.transaction(fn, {
      readPreference: 'primary',
      readConcern: { level: 'snapshot' },
      writeConcern: { w: 'majority' },
    })

  async function record(job, session) {
    const update = await projects.updateOne(
      { id: job.projectId, ownerId: job.ownerId },
      { $set: { latestJobId: job.id, status: job.status, updatedAt: job.updatedAt } },
      { session },
    )
    if (!update.matchedCount) missing()
    await logs.create([logEntry(job)], { session })
    return summary(job)
  }

  function submit(ownerId, id, { key, revision }, retry = false) {
    return transaction(async (session) => {
      const original = retry ? await required(jobs.findOne({ id, ownerId }).session(session)) : null
      const projectId = original?.projectId ?? id
      const project = await required(projects.findOne({ id: projectId, ownerId }).session(session))
      const expected = original?.revision ?? revision
      const retryOf = original?.id ?? null
      const previous = await jobs.findOne({ projectId, retryOf, key }).session(session).lean()
      if (previous) {
        if (previous.revision !== expected)
          conflict('KEY_REUSED', 'Key already used for a different revision.')
        return summary(previous)
      }
      checkSubmission(project, expected, original)
      const job = newJob(project, retryOf, now())
      // Write the project first so concurrent submissions conflict and re-read its state.
      const result = await record(job, session)
      await jobs.create([{ ...job, key }], { session })
      return result
    })
  }

  async function transitionJob(id, version, target, evidence = {}) {
    return transaction(async (session) => {
      const job = await required(jobs.findOne({ id }).session(session))
      const next = advance(job, version, target, evidence, now())
      if (target === 'building') {
        const records = manifest(evidence.files, id)
        await files.deleteMany({ jobId: id }, { session })
        await files.insertMany(records, { session, ordered: true })
      }
      const updated = await jobs.replaceOne({ id, version }, next, { session, runValidators: true })
      if (!updated.matchedCount) conflict('STALE_JOB', 'Job version changed.')
      return record(next, session)
    })
  }

  return {
    async register({ name, email, password }) {
      const user = {
        id: randomUUID(),
        name,
        email: email.trim().toLowerCase(),
        passwordHash: await passwordHash(password),
        createdAt: now(),
      }
      try {
        await users.create(user)
      } catch (error) {
        if (error.code === 11000 && error.keyPattern?.email) duplicateEmail()
        throw error
      }
      return publicUser(user)
    },
    async authenticate({ email, password }) {
      const user = await users
        .findOne({ email: email.trim().toLowerCase() })
        .select('+passwordHash')
        .lean()
      return verifyUser(user, password)
    },
    async createSession(userId) {
      const token = randomBytes(24).toString('base64url')
      await sessions.create({
        userId,
        digest: digest(token),
        expiresAt: new Date(Date.now() + sessionLifetime),
      })
      return token
    },
    async userForToken(token) {
      const session = await sessions
        .findOne({ digest: digest(token), expiresAt: { $gt: new Date() } })
        .lean()
      if (!session) return null
      const user = await users.findOne({ id: session.userId }).lean()
      return user ? publicUser(user) : null
    },
    async deleteSession(token) {
      await sessions.deleteOne({ digest: digest(token) })
    },
    async createProject(ownerId, input) {
      const time = now()
      const project = {
        id: randomUUID(),
        ownerId,
        ...projectFields(input),
        revision: 1,
        status: 'draft',
        latestJobId: null,
        createdAt: time,
        updatedAt: time,
      }
      await projects.create(project)
      return project
    },
    async listProjects(ownerId, { cursor, limit }) {
      const filter = { ownerId }
      if (cursor) {
        const row = await projects.findOne({ ownerId, id: cursor }).lean()
        check(row, 'Invalid cursor.')
        filter.$or = [
          { createdAt: { $lt: row.createdAt } },
          { createdAt: row.createdAt, id: { $lt: row.id } },
        ]
      }
      const rows = await projects
        .find(filter)
        .select('-_id -ownerId -requirements')
        .sort({ createdAt: -1, id: -1 })
        .limit(limit + 1)
        .lean()
      return pageOf(rows, limit, (row) => row.id)
    },
    getProject(ownerId, id) {
      return required(projects.findOne({ ownerId, id }))
    },
    async updateProject(ownerId, id, revision, changes) {
      const update = projectFields(changes, true)
      const result = await projects
        .findOneAndUpdate(
          { id, ownerId, revision },
          { $set: { ...update, updatedAt: now() }, $inc: { revision: 1 } },
          { returnDocument: 'after', runValidators: true },
        )
        .select('-_id')
        .lean()
      if (result) return result
      if (await projects.exists({ id, ownerId })) stale()
      missing()
    },
    deleteProject(ownerId, id) {
      return transaction(async (session) => {
        const project = await required(projects.findOne({ id, ownerId }).session(session))
        if (project.latestJobId && !finished(project))
          conflict('ACTIVE_JOB', 'Cannot remove an active project.')
        const ids = await jobs.distinct('id', { ownerId, projectId: id }).session(session)
        await projects.deleteOne({ ownerId, id }, { session })
        await files.deleteMany({ jobId: { $in: ids } }, { session })
        await logs.deleteMany({ jobId: { $in: ids } }, { session })
        await jobs.deleteMany({ ownerId, projectId: id }, { session })
      })
    },
    createJob: (ownerId, id, input) => submit(ownerId, id, input),
    retryJob: (ownerId, id, input) => submit(ownerId, id, input, true),
    async getJob(ownerId, id, { cursor, limit }) {
      const job = await required(jobs.findOne({ ownerId, id }))
      const sequence = cursor === undefined ? 0 : Number(cursor.split(':')[1])
      if (cursor !== undefined)
        check(
          Number.isSafeInteger(sequence) &&
            sequence > 0 &&
            sequence <= job.version &&
            cursor === id + ':' + sequence,
          'Invalid cursor.',
        )
      const rows = await logs
        .find({ jobId: id, sequence: { $gt: sequence, $lte: job.version } })
        .select('-_id')
        .sort({ sequence: 1 })
        .limit(limit + 1)
        .lean()
      return { ...summary(job), logs: pageOf(rows, limit, (row) => id + ':' + row.sequence) }
    },
    async getFiles(ownerId, projectId, id) {
      const job = await required(jobs.findOne({ ownerId, projectId, id }))
      if (job.status !== 'succeeded') conflict('UNAVAILABLE', 'Files are unavailable.')
      const rows = await files.find({ jobId: id }).select('-_id').sort({ path: 1 }).lean()
      if (!rows.length) conflict('UNAVAILABLE', 'Files are unavailable.')
      return rows
    },
    transitionJob,
    async expireJobs(timeoutMs) {
      check(Number.isSafeInteger(timeoutMs) && timeoutMs > 0)
      const cutoff = new Date(Date.now() - timeoutMs).toISOString()
      const expired = jobs
        .find({ status: { $nin: ['succeeded', 'failed'] }, updatedAt: { $lte: cutoff } })
        .select('id version')
        .lean()
        .cursor()
      for await (const job of expired) {
        try {
          await transitionJob(job.id, job.version, 'failed', { code: 'TIMEOUT' })
        } catch (error) {
          if (!['STALE_JOB', 'NOT_FOUND'].includes(error.code)) throw error
        }
      }
    },
  }
}
