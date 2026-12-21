import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { IncomingMessage, ServerResponse } from 'node:http'
import { PassThrough } from 'node:stream'

// Drive the real Express middleware in memory. The harness owns its expectations.
function client(app) {
  return async (method, path, expected, token, body) => {
    const req = new IncomingMessage(new PassThrough())
    req.method = method
    req.url = path
    req.headers = {}
    req.testSession = token
    if (body !== undefined) {
      const data = Buffer.from(JSON.stringify(body))
      req.headers['content-type'] = 'application/json'
      req.headers['content-length'] = String(data.length)
      req.push(data)
    }
    req.push(null)
    req.complete = true
    const res = new ServerResponse(req)
    const data = await new Promise((resolve, reject) => {
      res.end = (content) => resolve(content?.toString())
      app.handle(req, res, (error) => reject(error ?? new Error('Unhandled route')))
    })
    assert.equal(res.statusCode, expected)
    if (expected < 400 && expected !== 204) return JSON.parse(data)
  }
}

export async function verifyApplication(createApp, connection) {
  const app = await createApp(connection, (req) => req.testSession)
  const send = client(app)
  async function register(email) {
    const input = { email, password: randomBytes(20).toString('hex') }
    const user = await send('POST', '/auth/register', 201, null, input)
    assert.deepEqual(Object.keys(user).sort(), ['email', 'id'])
    assert.equal(user.email, email)
    const record = await connection.collection('users').findOne({ email })
    assert.equal(String(record._id), user.id)
    assert.ok(record.passwordHash && !record.passwordHash.includes(input.password))
    await send('POST', '/auth/login', 401, null, { email, password: 'incorrect' })
    const { token } = await send('POST', '/auth/login', 200, null, input)
    assert.ok(token)
    return { id: user.id, token }
  }
  const owner = await register('first@example.invalid')
  const other = await register('second@example.invalid')
  const key = owner.token
  await send('GET', '/tasks', 401)
  for (const body of [
    { title: ' ' },
    { title: 'x'.repeat(121) },
    { title: 'First', ownerId: other.id },
  ])
    await send('POST', '/tasks', 400, key, body)
  const task = await send('POST', '/tasks', 201, key, { title: '  First  ' })
  assert.match(task.id, /^[a-f0-9]{24}$/)
  assert.deepEqual(task, { id: task.id, title: 'First', completed: false })
  const path = '/tasks/' + task.id
  const collection = connection.collection('tasks')
  const stored = await collection.findOne({ title: 'First' })
  assert.equal(String(stored.ownerId), owner.id)
  assert.equal(String(stored._id), task.id)
  assert.deepEqual(await send('GET', '/tasks', 200, key), [task])
  assert.deepEqual(await send('GET', '/tasks', 200, other.token), [])
  await send('GET', path, 404, other.token)
  await send('PATCH', path, 404, other.token, { title: 'Other' })
  await send('DELETE', path, 404, other.token)
  assert.deepEqual(await send('GET', path, 200, key), task)
  await send('PATCH', path, 400, key, { ownerId: other.id })
  await send('PATCH', path, 200, key, { title: 'Updated', completed: true })
  assert.deepEqual(await send('GET', path, 200, key), {
    ...task,
    title: 'Updated',
    completed: true,
  })
  assert.equal((await collection.findOne({ _id: stored._id })).completed, true)
  await send('DELETE', path, 204, key)
  assert.equal(await collection.countDocuments(), 0)
  await send('POST', '/auth/logout', 204, key)
  await send('GET', '/tasks', 401, key)
}
