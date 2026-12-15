import console from 'node:console'
import { AtlasError, openAtlas, safeMessage } from '../src/atlas.js'
import process from 'node:process'

try {
  const db = await openAtlas()
  try {
    console.log('Atlas ping and indexes ready for', db.dbName)
  } finally {
    await db.close()
  }
} catch (error) {
  console.error(error instanceof AtlasError ? error.message : safeMessage(error))
  process.exitCode = 1
}
