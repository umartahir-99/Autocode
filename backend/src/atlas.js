import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { URL } from 'node:url'
import mongoose from 'mongoose'
import { modelsFor } from './models.js'
import { createMongoStore } from './mongo-store.js'
import { createApp } from './app.js'

export class AtlasError extends Error {}

export function atlasOptions(uri, mode) {
  if (!['development', 'test'].includes(mode)) throw new AtlasError('Unknown database mode.')
  if (!uri || /[<>\s]/.test(uri))
    throw new AtlasError('Set MONGODB_URI in backend/.env and replace the credential placeholders.')
  let url
  try {
    url = new URL(uri)
  } catch {
    throw new AtlasError('Invalid Atlas URI. Check password encoding.')
  }
  if (
    url.protocol !== 'mongodb+srv:' ||
    !/^[a-z0-9.-]+\.mongodb\.net$/i.test(url.hostname) ||
    !url.username ||
    !url.password ||
    url.port ||
    url.hash ||
    url.pathname !== '/' ||
    [...url.searchParams.keys()].some(
      (k) => !['retryWrites', 'w', 'appName', 'authSource'].includes(k),
    ) ||
    (url.searchParams.has('authSource') && url.searchParams.get('authSource') !== 'admin')
  ) {
    throw new AtlasError(
      'Use the Atlas Node.js driver URI with an empty database path and default options.',
    )
  }
  return {
    dbName: mode === 'test' ? 'autocode_test' : 'autocode_dev',
    tls: true,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    maxPoolSize: 6,
    autoCreate: true,
    autoIndex: true,
  }
}

export function safeMessage(error) {
  if (error?.code === 18 || error?.code === 8000)
    return 'Atlas rejected authentication. Check the database username and encoded password.'
  if (error?.code === 13)
    return 'Database permissions are insufficient. Check the database user roles.'
  if (error?.code === 11000) return 'A unique index conflicts with existing records.'
  if (['ENOTFOUND', 'ECONNREFUSED', 'ETIMEOUT', 'EAI_AGAIN', 'ESERVFAIL'].includes(error?.code))
    return 'Atlas DNS or network connection failed. Check the cluster hostname and network.'
  if (error?.name === 'MongooseServerSelectionError') {
    const servers = error.reason?.servers
    if (servers instanceof Map) {
      for (const server of servers.values()) {
        if (server.error?.cause?.code === 'ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR') {
          return 'Atlas TLS handshake failed before login. Check your current IP in the Atlas project IP Access List and verify the cluster is running.'
        }
      }
    }
    return 'Atlas is unreachable. Check the cluster, current IP access and outbound network.'
  }
  return 'Database operation failed. No connection details were logged.'
}

export async function openAtlas(mode = 'development') {
  let uri
  try {
    uri = parseEnv(readFileSync(new URL('../.env', import.meta.url), 'utf8')).MONGODB_URI
  } catch {
    throw new AtlasError(
      'Cannot load backend/.env. Copy backend/.env.example and configure MONGODB_URI.',
    )
  }
  const options = atlasOptions(uri, mode)
  const connection = mongoose.createConnection()
  try {
    await connection.openUri(uri, options)
    if (connection.name !== options.dbName) throw new AtlasError('Database mismatch')
    await connection.db.command({ ping: 1 })
    const models = modelsFor(connection)
    await Promise.all(Object.values(models).map((model) => model.init()))
    const store = createMongoStore(connection, models)
    return {
      app: createApp({ store }),
      store,
      models,
      dbName: connection.name,
      close: () => connection.destroy(),
    }
  } catch (error) {
    await connection.destroy().catch(() => {})
    throw new AtlasError(safeMessage(error))
  }
}
