import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { ApiError } from './validation.js'
import { conflict } from './jobs.js'

const derive = promisify(scrypt)
export const digest = (value) => createHash('sha256').update(value).digest('hex')
export const publicUser = ({ id, name, email }) => ({ id, name, email })
export const missing = () => {
  throw new ApiError(404, 'NOT_FOUND', 'Resource not found.')
}
export const stale = () => conflict('STALE_REVISION', 'Project revision changed.')
export const duplicateEmail = () =>
  conflict('DUPLICATE_EMAIL', 'An account with that email already exists.')
export const sessionLifetime = 3600000

export async function passwordHash(password) {
  const salt = randomBytes(16)
  const hash = await derive(password, salt, 32)
  return salt.toString('hex') + ':' + hash.toString('hex')
}

export async function verifyUser(user, password) {
  const [salt, hash] = user?.passwordHash.split(':') ?? []
  const actual = await derive(password, salt ? Buffer.from(salt, 'hex') : randomBytes(16), 32)
  return user && timingSafeEqual(actual, Buffer.from(hash, 'hex')) ? publicUser(user) : null
}

export function checkSubmission(project, revision, original) {
  if (project.revision !== revision) stale()
  if (project.platform !== 'web')
    throw new ApiError(422, 'UNSUPPORTED_PLATFORM', 'Mobile generation is unavailable.')
  if (original && (original.status !== 'failed' || original.id !== project.latestJobId))
    conflict('NOT_RETRYABLE', 'Only the latest failed job can be retried.')
  if (!['draft', 'failed', 'succeeded'].includes(project.status))
    conflict('ACTIVE_JOB', 'A job is already active.')
}
