import assert from 'node:assert/strict'
import test from 'node:test'
import { createInference } from '../src/inference.js'
import { requestError, responseError } from '../src/specification.js'
import web from '../../shared/examples/web.request.json' with { type: 'json' }
import success from '../../shared/examples/web.success.json' with { type: 'json' }
import mobile from '../../shared/examples/mobile.request.json' with { type: 'json' }
import unsupported from '../../shared/examples/mobile.error.json' with { type: 'json' }
import extra from '../../shared/examples/invalid.extra.json' with { type: 'json' }
import pair from '../../shared/examples/invalid.pair.json' with { type: 'json' }
import version from '../../shared/examples/invalid.version.json' with { type: 'json' }
import schema from '../../shared/schemas/inference.schema.json' with { type: 'json' }
import messages from '../../shared/inference-errors.json' with { type: 'json' }

const config = { provider: 'mock' }
const analyze = createInference(config)

test('web fixture is deterministic, clearly labeled and isolated between runs', async () => {
  const result = await analyze({ ...web, requirements: '  ' + web.requirements + '  ' })
  assert.deepEqual(result, { provider: 'mock', response: success })
  result.response.specification.features.pop()
  assert.deepEqual(await analyze(web), { provider: 'mock', response: success })
})

test('mobile and unknown web prompts fail explicitly without guessing or dropping features', async () => {
  assert.equal(requestError(mobile), null)
  assert.deepEqual(await analyze(mobile), { provider: 'mock', response: unsupported })
  assert.equal(responseError(mobile, success), 'UNSUPPORTED_CAPABILITY')
  const request = { ...web, requirements: web.requirements + ' Add payments.' }
  const result = await analyze(request)
  assert.equal(result.response.code, 'UNSUPPORTED_CAPABILITY')
  assert.deepEqual(await analyze(request), result)
})

test('malformed requests and mismatched stacks fail before provider invocation', async () => {
  let called = false
  const check = createInference(config, () => {
    called = true
  })
  for (const input of [
    null,
    [],
    {},
    pair,
    extra,
    { ...mobile, stack: 'mern' },
    { ...web, platform: 'desktop' },
    ...[null, 5, '   ', 'x'.repeat(4001)].map((requirements) => ({ ...web, requirements })),
  ]) {
    assert.equal((await check(input)).response.code, 'INVALID_INPUT')
  }
  assert.equal((await check(version)).response.code, 'UNSUPPORTED_VERSION')
  assert.equal(called, false)
  assert.equal(requestError({ ...web, requirements: 'x'.repeat(4000) }), null)
})

test('identifiers determine relationships regardless of ordering', () => {
  const result = structuredClone(success)
  for (const list of Object.values(result.specification)) {
    if (Array.isArray(list)) list.reverse()
  }
  result.specification.database_schemas[0].fields.reverse()
  result.specification.ui_components[0].bindings.reverse()
  assert.equal(responseError(web, result), null)
})

test('reject missing fields, duplicates, unsupported features and inconsistent references', async () => {
  const mutations = {
    missing: (s) => delete s.authentication,
    unknown: (s) => (s.script = 'untrusted'),
    unsupported: (s) => (s.features[0] = 'payments'),
    duplicate: (s) => (s.features[1] = 'registration'),
    page: (s) => (s.ui_components[1].page = 'Tasks'),
    binding: (s) => (s.ui_components[0].bindings = ['login']),
    form: (s) => s.ui_components[2].form_fields.push('ownerId'),
    entity: (s) => (s.database_schemas[0].entity = 'Task'),
    field: (s) => (s.database_schemas[1].fields[2].name = 'title'),
    email: (s) => delete s.database_schemas[0].fields[0].unique,
    reference: (s) => (s.database_schemas[1].fields[0].references = 'Task'),
    length: (s) => (s.database_schemas[1].fields[1].max_length = 121),
    type: (s) => (s.database_schemas[1].fields[2].type = 'string'),
    operation: (s) => (s.api_specifications[1].id = 'register'),
    method: (s) => (s.api_specifications[3].method = 'GET'),
    path: (s) => (s.api_specifications[5].path = '/tasks'),
    auth: (s) => (s.api_specifications[4].authorization = 'public'),
    input: (s) => s.api_specifications[3].inputs.push('ownerId'),
    output: (s) => (s.api_specifications[4].output = 'task'),
    ownership: (s) => (s.authentication.ownership = 'User.email'),
    title: (s) => (s.validation_rules.title_max_length = 119),
    isolation: (s) => s.test_expectations.pop(),
  }
  for (const [name, mutate] of Object.entries(mutations)) {
    const response = structuredClone(success)
    mutate(response.specification)
    const result = await createInference(config, () => response)(web)
    assert.equal(result.response.code, 'INVALID_OUTPUT', name)
    assert.equal(result.response.specification, undefined)
  }
})

test('malformed envelopes and warnings fail closed, provider details stay private', async () => {
  assert.deepEqual(
    Object.keys(messages).sort(),
    [...schema.definitions.error.properties.code.enum].sort(),
  )
  for (const response of [
    null,
    web,
    { ...success, status: 'failed' },
    { ...success, warnings: ['ignored feature'] },
    { ...success, specification: null },
    { ...unsupported, code: 'OTHER' },
    { ...unsupported, request_id: '' },
    { ...unsupported, message: 'x'.repeat(241) },
  ]) {
    assert.equal(responseError(web, response), 'INVALID_OUTPUT')
  }
  assert.equal(responseError(web, { ...success, schema_version: '2' }), 'UNSUPPORTED_VERSION')
  for (const code of Object.keys(messages)) {
    const check = createInference(config, () => ({
      code,
      message: 'private',
      request_id: 'private',
    }))
    const { response } = await check(web)
    assert.equal(response.code, code)
    assert.doesNotMatch(JSON.stringify(response), /private/)
  }
})

test('provider configuration is explicit and exceptions never leak or fall back', async () => {
  for (const provider of [undefined, 'real', 'other']) {
    assert.throws(() => createInference({ provider }), RangeError)
  }
  for (const timeoutMs of [0, 1.5, 60001]) {
    assert.throws(() => createInference({ ...config, timeoutMs }), RangeError)
  }
  const check = createInference(config, async () => {
    throw new Error('private details')
  })
  const result = await check(web)
  assert.equal(result.response.code, 'UNAVAILABLE')
  assert.doesNotMatch(JSON.stringify(result), /private/)
})

test('deadline aborts a stalled provider and ignores late results', async () => {
  let signal
  const late = Promise.withResolvers()
  const check = createInference({ ...config, timeoutMs: 10 }, (_, cancel) => {
    signal = cancel
    return late.promise
  })
  const result = await check(web)
  assert.ok(signal.aborted)
  late.resolve(success)
  assert.equal(result.response.code, 'TIMEOUT')
})
