import express from 'express'
import { randomUUID } from 'node:crypto'
import { createApi } from './api.js'
import { createMemoryStore } from './store.js'
import { ApiError } from './validation.js'

export function createApp({ store = createMemoryStore() } = {}) {
  const app = express()
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    req.requestId = randomUUID()
    res.set('x-request-id', req.requestId)
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.use(express.json({ limit: '32kb', inflate: false }))
  app.use('/api', createApi(store))
  app.use(() => {
    throw new ApiError(404, 'NOT_FOUND', 'Route not found.')
  })
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error)
    let problem = error
    if (!(error instanceof ApiError)) {
      if (error.type === 'entity.too.large')
        problem = new ApiError(413, 'TOO_LARGE', 'Request too large.')
      else if (error.status === 415)
        problem = new ApiError(415, 'UNSUPPORTED_MEDIA', 'Unsupported encoding.')
      else if (error.status === 400 || error instanceof URIError)
        problem = new ApiError(400, 'BAD_REQUEST', 'Malformed request.')
      else problem = new ApiError(500, 'INTERNAL_ERROR', 'Internal server error.')
    }
    const { status, code, message } = problem
    res.status(status).json({ error: { code, message, request_id: req.requestId } })
  })
  return app
}
