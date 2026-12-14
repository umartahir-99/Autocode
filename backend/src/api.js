import { Router } from 'express'
import { health } from './controllers/health.js'
import {
  ApiError,
  check,
  credentials,
  fields,
  page,
  projectFields,
  revision,
  submission,
} from './validation.js'

export function createApi(store) {
  const router = Router()
  router.get('/health', health)
  for (const action of ['register', 'login']) {
    router.post('/auth/' + action, async (req, res) => {
      const register = action === 'register'
      const input = credentials(req.body, register)
      const user = register ? await store.register(input) : await store.authenticate(input)
      if (!user) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
      res
        .status(register ? 201 : 200)
        .json({ data: { user, token: await store.createSession(user.id) } })
    })
  }
  router.use(async (req, _res, next) => {
    const token = /^Bearer ([a-zA-Z0-9_-]{32})$/i.exec(req.get('authorization') ?? '')?.[1]
    const user = token && (await store.userForToken(token))
    if (!user) throw new ApiError(401, 'UNAUTHORIZED', 'Authentication is required.')
    req.user = user
    req.token = token
    next()
  })
  router.get('/auth/me', (req, res) => res.json({ data: req.user }))
  router.post('/auth/logout', async (req, res) => {
    await store.deleteSession(req.token)
    res.status(204).end()
  })

  router.get('/projects', async (req, res) => {
    res.json({ data: await store.listProjects(req.user.id, page(req.query)) })
  })
  router.post('/projects', async (req, res) => {
    res.status(201).json({ data: await store.createProject(req.user.id, projectFields(req.body)) })
  })
  router.get('/projects/:id', async (req, res) => {
    res.json({ data: await store.getProject(req.user.id, req.params.id) })
  })
  router.patch('/projects/:id', async (req, res) => {
    const changes = projectFields(req.body, true)
    res.json({
      data: await store.updateProject(
        req.user.id,
        req.params.id,
        revision(req.body.revision),
        changes,
      ),
    })
  })
  router.delete('/projects/:id', async (req, res) => {
    await store.deleteProject(req.user.id, req.params.id)
    res.status(204).end()
  })
  router.post('/projects/:id/generate', async (req, res) => {
    res
      .status(202)
      .json({ data: await store.createJob(req.user.id, req.params.id, submission(req)) })
  })
  router.get('/jobs/:id', async (req, res) => {
    res.json({ data: await store.getJob(req.user.id, req.params.id, page(req.query)) })
  })
  router.post('/jobs/:id/retry', async (req, res) => {
    res
      .status(202)
      .json({ data: await store.retryJob(req.user.id, req.params.id, submission(req, true)) })
  })
  router.get('/projects/:id/files', async (req, res) => {
    fields(req.query, ['jobId'])
    check(typeof req.query.jobId === 'string' && req.query.jobId.length > 0, 'Supply a jobId.')
    res.json({ data: await store.getFiles(req.user.id, req.params.id, req.query.jobId) })
  })
  return router
}
