import { randomUUID } from 'node:crypto'
import { ApiError, check, fields } from './validation.js'

const transitions = new Map([
  ['queued', ['analyzing', 'failed']],
  ['analyzing', ['generating', 'failed']],
  ['generating', ['building', 'failed']],
  ['building', ['testing', 'correcting', 'failed']],
  ['testing', ['succeeded', 'correcting', 'failed']],
  ['correcting', ['building', 'failed']],
  ['succeeded', []],
  ['failed', []],
])

export const finished = (job) => job.status === 'succeeded' || job.status === 'failed'

export function conflict(code, message) {
  throw new ApiError(409, code, message)
}

export function manifest(files, jobId) {
  check(
    Array.isArray(files) && files.length > 0 && files.length <= 1000,
    'A bounded file manifest is required.',
  )
  const paths = new Set()
  return files.map((file) => {
    fields(file, ['path', 'size', 'checksum'])
    const { path, size, checksum } = file
    check(
      typeof path === 'string' &&
        path.length <= 240 &&
        path
          .split('/')
          .every(
            (part) =>
              /^[a-zA-Z0-9_.@-]+$/.test(part) &&
              !part.endsWith('.') &&
              !/^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(part) &&
              !/^\.env(?:\.|$)/i.test(part),
          ),
      'Unsafe file path.',
    )
    check(!paths.has(path.toLowerCase()), 'Duplicate file path.')
    paths.add(path.toLowerCase())
    check(
      Number.isSafeInteger(size) &&
        size >= 0 &&
        typeof checksum === 'string' &&
        /^[a-f0-9]{64}$/.test(checksum),
      'Invalid file metadata.',
    )
    return { jobId, path, size, checksum }
  })
}

export function newJob(project, retryOf, now) {
  const { id: projectId, ownerId, revision, name, requirements, platform } = project
  return {
    id: randomUUID(),
    ownerId,
    projectId,
    revision,
    retryOf,
    input: { name, requirements, platform },
    status: 'queued',
    stage: 'queued',
    attempts: 0,
    version: 1,
    failures: [],
    error: null,
    result: null,
    createdAt: now,
    updatedAt: now,
  }
}

// Only internal callers can report stage evidence. Compare the version on every write.
export function advance(job, version, target, evidence, now) {
  if (job.version !== version) conflict('STALE_JOB', 'Job version changed.')
  if (!transitions.get(job.status).includes(target))
    conflict('INVALID_TRANSITION', 'Invalid job transition.')
  let error = null
  let result = null
  let failures = job.failures
  if (target === 'correcting') {
    const { fingerprint, supported } = evidence
    if (
      supported !== true ||
      typeof fingerprint !== 'string' ||
      !/^[a-f0-9]{64}$/.test(fingerprint)
    )
      error = 'UNSUPPORTED_FAILURE'
    else if (failures.includes(fingerprint)) error = 'REPEATED_FAILURE'
    else if (job.attempts >= 3) error = 'CORRECTION_LIMIT'
    else failures = [...failures, fingerprint]
    if (error) target = 'failed'
  } else if (target === 'failed') {
    error = ['TIMEOUT', 'INTERRUPTED', 'SAFETY_VIOLATION'].includes(evidence.code)
      ? evidence.code
      : 'JOB_FAILED'
  } else if (target === 'testing' && evidence.buildPassed !== true) {
    conflict('BUILD_REQUIRED', 'A passing build is required.')
  } else if (target === 'succeeded') {
    const { passed, total } = evidence
    if (!Number.isSafeInteger(total) || total < 1 || passed !== total)
      conflict('TESTS_REQUIRED', 'Passing tests are required.')
    result = { passed, total }
  }
  return {
    ...job,
    status: target,
    stage: target,
    version: job.version + 1,
    attempts: failures.length,
    failures,
    error,
    result,
    updatedAt: now,
  }
}

export function logEntry(job) {
  const { id: jobId, version: sequence, stage, updatedAt: timestamp, error } = job
  // Only known states and error codes enter logs. Discard raw worker diagnostics.
  return {
    jobId,
    sequence,
    stage,
    timestamp,
    severity: error ? 'error' : 'info',
    message: error || 'Job ' + stage,
  }
}

export function summary(job) {
  const {
    id,
    projectId,
    revision,
    retryOf,
    status,
    stage,
    attempts,
    version,
    error,
    result,
    createdAt,
    updatedAt,
  } = job
  return structuredClone({
    id,
    projectId,
    revision,
    retryOf,
    status,
    stage,
    attempts,
    version,
    error,
    result,
    createdAt,
    updatedAt,
  })
}
