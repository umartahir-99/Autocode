import assert from 'node:assert/strict'
import test from 'node:test'
import { accounts } from './auth.js'
import { tasks, taskInput } from './tasks.js'

test('register, reject incorrect password, sign in and revoke the session', async () => {
  let record
  const auth = accounts({
    async create(data) {
      record = { ...data, id: 'user' }
      return record
    },
    findOne: () => ({ select: () => record }),
  })
  const input = { email: 'test@example.invalid', password: 'temporary-test-input' }
  assert.deepEqual(await auth.register(input), { id: 'user', email: input.email })
  assert.ok(!record.passwordHash.includes(input.password))
  assert.equal(await auth.login({ ...input, password: 'incorrect' }), null)
  const { token } = await auth.login(input)
  assert.equal(auth.owner(token), 'user')
  auth.logout(token)
  assert.equal(auth.owner(token), null)
})

test('title and completion validation protects server-managed fields', () => {
  assert.equal(taskInput({ title: '  ' }, true), null)
  assert.equal(taskInput({ title: 'x'.repeat(121) }, true), null)
  assert.equal(taskInput({ title: 'Task', ownerId: 'other' }, true), null)
  assert.equal(taskInput({ completed: 'false' }, false), null)
  assert.deepEqual(taskInput({ title: '  Task ' }, true), { title: 'Task' })
})

test('create, list, read, edit, complete and delete are owner scoped', async () => {
  let row
  const find = ({ _id, ownerId }) => (row && row.id === _id && row.ownerId === ownerId ? row : null)
  const api = tasks({
    create: (data) => (row = { ...data, id: '1', completed: false }),
    find: ({ ownerId }) => ({ sort: () => (row?.ownerId === ownerId ? [row] : []) }),
    findOne: find,
    findOneAndUpdate: (filter, update) => find(filter) && Object.assign(row, update.$set),
    findOneAndDelete(filter) {
      const match = find(filter)
      if (match) row = null
      return match
    },
  })
  const task = await api.createTask('a', undefined, { title: 'First' })
  assert.deepEqual(await api.listTasks('a'), [task])
  assert.deepEqual(await api.listTasks('b'), [])
  assert.equal(await api.readTask('b', '1'), null)
  assert.equal(await api.updateTask('b', '1', { title: 'Other' }), null)
  assert.equal(await api.deleteTask('b', '1'), null)
  assert.equal((await api.readTask('a', '1')).title, 'First')
  await api.updateTask('a', '1', { title: 'Edited' })
  await api.updateTask('a', '1', { completed: true })
  assert.equal(row.title, 'Edited')
  assert.equal(row.completed, true)
  await api.deleteTask('a', '1')
  assert.equal(await api.readTask('a', '1'), null)
})
