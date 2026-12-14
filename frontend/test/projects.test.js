import test from 'node:test'
import assert from 'node:assert/strict'
import { platforms, validateAccess, validateProject, listProjects } from '../src/projects.js'

test('only registration requires a display name', () => {
  const values = { name: ' ', email: 'user@example.com', password: '12345678' }
  assert.deepEqual(validateAccess(values, false), {})
  assert.ok(validateAccess(values, true).name)
  assert.deepEqual(validateAccess({ ...values, name: 'User' }, true), {})
})

test('invalid email and short password report both errors', () => {
  const values = { email: 'invalid', password: '1234567' }
  assert.deepEqual(Object.keys(validateAccess(values, false)), ['email', 'password'])
})

test('project validation enforces trimmed limits and supported platforms', () => {
  const base = { name: 'Project', platform: platforms[0], requirements: 'Description' }
  for (const platform of platforms) assert.deepEqual(validateProject({ ...base, platform }), {})
  for (const name of [' ', 'n'.repeat(81)]) assert.ok(validateProject({ ...base, name }).name)
  for (const requirements of [' ', 'r'.repeat(4001)])
    assert.ok(validateProject({ ...base, requirements }).requirements)
  assert.deepEqual(
    validateProject({ ...base, name: ' ' + 'a'.repeat(80), requirements: 'x'.repeat(4000) + ' ' }),
    {},
  )
  assert.ok(validateProject({ ...base, platform: 'other' }).platform)
})

test('search and status filters preserve the source order and records', () => {
  const first = { name: 'Field notes', status: 'Failed' }
  const second = { name: 'Field guide', status: 'Completed' }
  const projects = Object.freeze([first, second])
  assert.deepEqual(listProjects(projects, ' FIELD ', 'Failed'), [first])
  assert.deepEqual(listProjects(projects, 'notes', 'Completed'), [])
  assert.deepEqual(listProjects(projects, 'field', 'All'), [first, second])
  assert.deepEqual(listProjects(projects, '', 'All', true), [second, first])
  assert.deepEqual(listProjects([], '', 'All'), [])
})
