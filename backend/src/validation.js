export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function check(condition, message = 'Invalid request.') {
  if (!condition) throw new ApiError(400, 'INVALID_INPUT', message)
}

export function fields(body, allowed) {
  check(body && typeof body === 'object' && !Array.isArray(body))
  check(
    Object.keys(body).every((key) => allowed.includes(key)),
    'Unexpected field.',
  )
}

function text(value, max) {
  check(typeof value === 'string' && value.trim() && value.trim().length <= max)
  return value.trim()
}

export function credentials(body, register) {
  fields(body, register ? ['name', 'email', 'password'] : ['email', 'password'])
  const email = text(body.email, 254).toLowerCase()
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Enter a valid email.')
  const { password } = body
  check(
    typeof password === 'string' &&
      password.length >= 8 &&
      password.length <= 256 &&
      password.trim(),
    'Use 8 to 256 characters.',
  )
  return { email, password, ...(register ? { name: text(body.name, 80) } : {}) }
}

export function revision(value) {
  check(Number.isSafeInteger(value) && value > 0, 'A positive revision is required.')
  return value
}

export function projectFields(body, edit = false) {
  const editable = ['name', 'requirements', 'platform']
  fields(body, edit ? [...editable, 'revision'] : editable)
  const changes = {}
  if (!edit || Object.hasOwn(body, 'name')) changes.name = text(body.name, 80)
  if (!edit || Object.hasOwn(body, 'requirements'))
    changes.requirements = text(body.requirements, 4000)
  if (!edit || Object.hasOwn(body, 'platform')) {
    const { platform } = body
    if (['web', 'MERN Web'].includes(platform)) changes.platform = 'web'
    else if (['mobile', 'React Native Mobile'].includes(platform)) changes.platform = 'mobile'
    else throw new ApiError(422, 'UNSUPPORTED_PLATFORM', 'Unsupported platform.')
  }
  check(Object.keys(changes).length, 'Supply at least one editable field.')
  return changes
}

export function page(query) {
  fields(query, ['cursor', 'limit'])
  const { limit = '20', cursor } = query
  check(typeof limit === 'string' && /^(?:[1-9]\d?|100)$/.test(limit), 'Invalid page size.')
  check(
    cursor === undefined ||
      (typeof cursor === 'string' && cursor.length > 0 && cursor.length <= 128),
    'Invalid cursor.',
  )
  return { limit: Number(limit), cursor }
}

export function submission(req, retry = false) {
  fields(req.body ?? {}, retry ? [] : ['revision'])
  const key = req.get('idempotency-key')
  check(
    typeof key === 'string' && /^[A-Za-z0-9._-]{1,128}$/.test(key),
    'Supply an Idempotency-Key header.',
  )
  return { key, ...(!retry ? { revision: revision(req.body?.revision) } : {}) }
}
