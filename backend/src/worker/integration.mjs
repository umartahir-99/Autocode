import mongoose from 'mongoose'
import { createApp } from '/work/backend/app.js'
import { verifyApplication } from './application.mjs'

const uri = process.env.AUTOCODE_MONGO_URI
if (typeof uri !== 'string' || uri !== 'mongodb://mongo:27017/autocode_worker')
  throw new Error('INVALID_DATABASE_CONFIGURATION')
let connection
for (let attempt = 0; attempt < 30; attempt += 1) {
  try {
    connection = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 1000 }).asPromise()
    break
  } catch (error) {
    if (attempt === 29) throw error
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
}
try {
  await verifyApplication(createApp, connection)
} finally {
  await connection.dropDatabase()
  await connection.close()
}
