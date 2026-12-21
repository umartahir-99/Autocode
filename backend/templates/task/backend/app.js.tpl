import express from 'express'
import contract from '../shared/contract.json' with { type: 'json' }
import { models } from './models.js'
import { accounts } from './auth.js'
import { tasks, taskInput } from './tasks.js'

function credentials({ email, password }) {
  if (typeof email !== 'string' || typeof password !== 'string') return null
  email = email.trim().toLowerCase()
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null
  if (password.length < 8 || password.length > 256 || !password.trim()) return null
  return { email, password }
}

const taskView = ({ id, title, completed }) => ({ id, title, completed })

// The isolated runner supplies the generated app's database and session transport.
export async function createApp(connection, readToken) {
  const { User, Task } = models(connection)
  await Promise.all([User.init(), Task.init()])
  const auth = accounts(User)
  const actions = tasks(Task)
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '8kb' }))

  for (const [name, operation] of Object.entries(contract.operations)) {
    app[operation.method.toLowerCase()](operation.path, async (req, res) => {
      const body = req.body ?? {}
      if (Array.isArray(body) || Object.keys(body).some((k) => !operation.inputs.includes(k)))
        return res.sendStatus(400)
      if (operation.authorization === 'public') {
        const input = credentials(body)
        if (!input) return res.sendStatus(400)
        const result = await auth[name](input)
        if (!result) return res.sendStatus(401)
        return res.status(name === 'register' ? 201 : 200).json(result)
      }

      const token = readToken(req)
      const owner = auth.owner(token)
      if (!owner) return res.sendStatus(401)
      if (name === 'logout') {
        auth.logout(token)
        return res.sendStatus(204)
      }
      const { id } = req.params
      if (id !== undefined && !/^[a-f0-9]{24}$/i.test(id)) return res.sendStatus(404)
      const input = operation.inputs.length ? taskInput(body, name === 'createTask') : {}
      if (!input) return res.sendStatus(400)
      const result = await actions[name](owner, id, input)
      if (!result) return res.sendStatus(404)
      if (name === 'deleteTask') return res.sendStatus(204)
      if (name === 'listTasks') return res.json(result.map(taskView))
      res.status(name === 'createTask' ? 201 : 200).json(taskView(result))
    })
  }
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error)
    if (error.code === 11000) return res.sendStatus(409)
    if (error.type === 'entity.too.large') return res.sendStatus(413)
    if (error.type === 'entity.parse.failed' || error.name === 'ValidationError')
      return res.sendStatus(400)
    res.sendStatus(500)
  })
  return app
}
