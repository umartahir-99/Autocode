import { Schema } from 'mongoose'

const text = { type: String, required: true }
const id = { ...text, unique: true }
const count = { type: Number, required: true, min: 0 }
const hash = { ...text, match: /^[0-9a-f]{64}$/ }
const input = {
  name: { ...text, maxLength: 80 },
  requirements: { ...text, maxLength: 4000 },
  platform: { ...text, enum: ['web', 'mobile'] },
}
const timestamps = { createdAt: text, updatedAt: text }

export function modelsFor(connection) {
  function model(name, fields, indexes = []) {
    const schema = new Schema(fields, {
      versionKey: false,
      id: false,
      strict: 'throw',
      bufferCommands: false,
    })
    for (const [keys, options] of indexes) schema.index(keys, options)
    return connection.model(name, schema, name)
  }
  return {
    users: model('users', {
      id,
      name: input.name,
      email: { ...text, unique: true, lowercase: true, trim: true },
      passwordHash: { ...text, select: false },
      createdAt: text,
    }),
    sessions: model('sessions', {
      digest: { ...hash, unique: true },
      userId: { ...text, index: true },
      expiresAt: { type: Date, required: true, expires: 0 },
    }),
    projects: model(
      'projects',
      {
        id,
        ownerId: text,
        ...input,
        revision: count,
        status: text,
        latestJobId: { type: String, default: null },
        ...timestamps,
      },
      [[{ ownerId: 1, createdAt: -1, id: -1 }]],
    ),
    jobs: model(
      'generationjobs',
      {
        id,
        projectId: text,
        ownerId: text,
        revision: count,
        retryOf: { type: String, default: null },
        key: text,
        input: new Schema(input, { _id: false, strict: 'throw' }),
        status: text,
        stage: text,
        version: count,
        attempts: count,
        failures: [String],
        result: {
          type: new Schema({ passed: count, total: count }, { _id: false }),
          default: null,
        },
        error: { type: String, default: null },
        ...timestamps,
      },
      [
        [{ projectId: 1, retryOf: 1, key: 1 }, { unique: true }],
        [{ ownerId: 1, projectId: 1, createdAt: -1 }],
        [{ status: 1, updatedAt: 1 }],
      ],
    ),
    files: model('generatedfiles', { jobId: text, path: text, size: count, checksum: hash }, [
      [{ jobId: 1, path: 1 }, { unique: true }],
    ]),
    logs: model(
      'executionlogs',
      {
        jobId: text,
        sequence: count,
        stage: text,
        timestamp: text,
        severity: { ...text, enum: ['info', 'error'] },
        message: text,
      },
      [[{ jobId: 1, sequence: 1 }, { unique: true }]],
    ),
  }
}
