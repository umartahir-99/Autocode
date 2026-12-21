import { isDeepStrictEqual } from 'node:util'
import schema from '../../shared/schemas/inference.schema.json' with { type: 'json' }

const { request, success, specification, error } = schema.definitions
const version = request.properties.schema_version.const

function exactKeys(value, keys) {
  return (
    value !== null &&
    typeof value === 'object' &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  )
}

function boundedText(value, limit) {
  return (
    typeof value === 'string' &&
    value.length <= limit * 2 &&
    value.trim().length > 0 &&
    [...value].length <= limit
  )
}

export function requestError(input) {
  if (!exactKeys(input, request.required)) return 'INVALID_INPUT'
  const { schema_version, requirements, platform, stack } = input
  if (typeof schema_version !== 'string') return 'INVALID_INPUT'
  if (schema_version !== version) return 'UNSUPPORTED_VERSION'
  if (
    !boundedText(requirements, request.properties.requirements.maxLength) ||
    !request.properties.platform.enum.includes(platform) ||
    stack !== (platform === 'web' ? 'mern' : 'react_native')
  )
    return 'INVALID_INPUT'
  return null
}

// The draft has one closed web profile. Match by identifier, independent of list order.
function sameMembers(list, expected) {
  return (
    Array.isArray(list) &&
    list.length === expected.length &&
    expected.every((item) => list.includes(item))
  )
}

function matchesRows(rows, key, rules, check) {
  if (!Array.isArray(rows) || rows.length !== Object.keys(rules).length) return false
  return Object.entries(rules).every(([id, rule]) => {
    const row = rows.find((item) => item?.[key] === id)
    return row && check(row, rule)
  })
}

const entities = {
  User: { email: { type: 'string', unique: true } },
  Task: {
    ownerId: { type: 'reference', references: 'User' },
    title: { type: 'string', max_length: 120 },
    completed: { type: 'boolean', default: false },
  },
}

const credentials = ['email', 'password']
const editable = ['title', 'completed']
const operations = {
  register: ['POST', '/auth/register', credentials, 'public', 'user'],
  login: ['POST', '/auth/login', credentials, 'public', 'session'],
  logout: ['POST', '/auth/logout', [], 'authenticated', 'none'],
  createTask: ['POST', '/tasks', ['title'], 'owner', 'task'],
  listTasks: ['GET', '/tasks', [], 'owner', 'task_list'],
  readTask: ['GET', '/tasks/:id', [], 'owner', 'task'],
  updateTask: ['PATCH', '/tasks/:id', editable, 'owner', 'task'],
  deleteTask: ['DELETE', '/tasks/:id', [], 'owner', 'none'],
}
const screens = {
  Register: [credentials, ['register']],
  Login: [credentials, ['login']],
  Tasks: [editable, ['listTasks', 'createTask', 'readTask', 'updateTask', 'deleteTask', 'logout']],
}

function validEntity(table, fields) {
  return (
    exactKeys(table, schema.definitions.entity.required) &&
    matchesRows(table.fields, 'name', fields, (field, rule) =>
      isDeepStrictEqual(field, { name: field.name, required: true, ...rule }),
    )
  )
}

function validOperation(op, [method, path, inputs, auth, output]) {
  return (
    exactKeys(op, schema.definitions.operation.required) &&
    op.method === method &&
    op.path === path &&
    sameMembers(op.inputs, inputs) &&
    op.authorization === auth &&
    op.output === output
  )
}

function validScreen(screen, [fields, bindings]) {
  return (
    exactKeys(screen, schema.definitions.screen.required) &&
    sameMembers(screen.form_fields, fields) &&
    sameMembers(screen.bindings, bindings)
  )
}

function validSpecification(spec) {
  const { properties } = specification
  return (
    exactKeys(spec, specification.required) &&
    spec.application_type === properties.application_type.const &&
    spec.platform === properties.platform.const &&
    sameMembers(spec.features, properties.features.items.enum) &&
    sameMembers(spec.test_expectations, properties.test_expectations.items.enum) &&
    exactKeys(spec.authentication, properties.authentication.required) &&
    spec.authentication.ownership === 'Task.ownerId' &&
    sameMembers(
      spec.authentication.methods,
      properties.authentication.properties.methods.items.enum,
    ) &&
    isDeepStrictEqual(spec.validation_rules, {
      trim_title: true,
      title_min_length: 1,
      title_max_length: entities.Task.title.max_length,
    }) &&
    matchesRows(spec.database_schemas, 'entity', entities, validEntity) &&
    matchesRows(spec.api_specifications, 'id', operations, validOperation) &&
    matchesRows(spec.ui_components, 'page', screens, validScreen)
  )
}

// Return a safe code only. Provider messages and diagnostics are untrusted.
export function responseError(input, response) {
  if (exactKeys(response, error.required)) {
    const { code, message, request_id } = response
    return error.properties.code.enum.includes(code) &&
      boundedText(message, error.properties.message.maxLength) &&
      boundedText(request_id, error.properties.request_id.maxLength)
      ? code
      : 'INVALID_OUTPUT'
  }
  if (!exactKeys(response, success.required) || response.status !== success.properties.status.const)
    return 'INVALID_OUTPUT'
  const { schema_version, warnings, specification: spec } = response
  if (schema_version !== version || schema_version !== input.schema_version)
    return 'UNSUPPORTED_VERSION'
  // Until warning semantics are agreed, never accept a potentially dropped requirement.
  if (!Array.isArray(warnings) || warnings.length !== 0) return 'INVALID_OUTPUT'
  if (input.platform !== 'web') return 'UNSUPPORTED_CAPABILITY'
  return validSpecification(spec) ? null : 'INVALID_OUTPUT'
}
