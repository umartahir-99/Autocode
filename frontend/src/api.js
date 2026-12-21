import { platforms } from './projects.js'

function request(path, options, signal, timeoutMs = 12000) {
  const timeout = globalThis.AbortSignal.timeout(timeoutMs)
  return globalThis.fetch(path, {
    method: 'GET',
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: signal ? globalThis.AbortSignal.any([signal, timeout]) : timeout,
    ...options,
  })
}

function post(path, options, signal) {
  return request(path, { method: 'POST', ...options }, signal)
}

const projectStatuses = {
  draft: 'Draft',
  queued: 'Running',
  analyzing: 'Running',
  generating: 'Running',
  building: 'Running',
  testing: 'Running',
  correcting: 'Running',
  succeeded: 'Completed',
  failed: 'Failed',
}

function readSummary(item) {
  const { id, name, platform, status, createdAt } = item ?? {}
  if (
    typeof id !== 'string' ||
    !/^[a-zA-Z0-9_-]+$/.test(id) ||
    typeof name !== 'string' ||
    !name.trim() ||
    !['web', 'mobile'].includes(platform) ||
    typeof status !== 'string' ||
    !Object.hasOwn(projectStatuses, status) ||
    typeof createdAt !== 'string' ||
    !Number.isFinite(Date.parse(createdAt))
  )
    return null
  return { id, name, platform, status, createdAt }
}

function displayProject(item) {
  return {
    ...item,
    platform: platforms[item.platform === 'web' ? 0 : 1],
    status: projectStatuses[item.status],
  }
}

// Keep only fields needed by the two list views on both sides of the proxy.
export function readProjectPage(data) {
  const { items, next_cursor } = data ?? {}
  if (!Array.isArray(items) || items.length > 100) return null
  if (
    next_cursor !== null &&
    (typeof next_cursor !== 'string' || !next_cursor || next_cursor.length > 128 || !items.length)
  )
    return null
  const summaries = items.map(readSummary)
  if (summaries.includes(null)) return null
  return { items: summaries, next_cursor }
}

export async function fetchProjects(token, signal) {
  const projects = []
  const ids = new Set()
  const cursors = new Set()
  let cursor = null
  try {
    do {
      signal?.throwIfAborted()
      const path = '/api/projects' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : '')
      const response = await request(
        path,
        { headers: { Authorization: 'Bearer ' + token } },
        signal,
      )
      if (response.status === 401) return { error: 'expired' }
      if (response.status !== 200) return { error: 'unavailable' }
      const page = readProjectPage((await response.json())?.data)
      if (!page || cursors.has(page.next_cursor)) return { error: 'unavailable' }
      cursor = page.next_cursor
      cursors.add(cursor)
      for (const item of page.items) {
        if (ids.has(item.id)) return { error: 'unavailable' }
        ids.add(item.id)
        projects.push(displayProject(item))
      }
    } while (cursor)
    return { projects }
  } catch {
    return { error: 'unavailable' }
  }
}

export const projectIdPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i

export function readProject(data, expectedId) {
  const summary = readSummary(data)
  const { requirements, revision, updatedAt } = data ?? {}
  if (
    !summary ||
    !projectIdPattern.test(summary.id) ||
    (expectedId && summary.id !== expectedId) ||
    typeof requirements !== 'string' ||
    !requirements.trim() ||
    !Number.isSafeInteger(revision) ||
    revision < 1 ||
    typeof updatedAt !== 'string' ||
    !Number.isFinite(Date.parse(updatedAt))
  )
    return null
  return { ...summary, requirements, revision, updatedAt }
}

async function projectRequest(method, token, signal, id, values) {
  if (method !== 'POST' && !projectIdPattern.test(id)) return { error: 'missing' }
  const path = '/api/projects' + (id ? '/' + id : '')
  const headers = { Authorization: 'Bearer ' + token }
  const options = { method, headers }
  if (values) {
    const { name, requirements, platform, revision } = values
    const fields = {
      name,
      requirements,
      platform: platform === platforms[0] ? 'web' : platform === platforms[1] ? 'mobile' : platform,
    }
    if (method === 'PATCH') fields.revision = revision
    headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(fields)
  }
  try {
    const response = await request(path, options, signal)
    if (response.status === 401) return { error: 'expired' }
    if (response.status === 404 && id) return { error: 'missing' }
    if (response.status === 409) return { error: 'conflict' }
    if ([400, 413, 422].includes(response.status)) return { error: 'invalid' }
    if (method === 'DELETE')
      return response.status === 204 ? { deleted: true } : { error: 'unavailable' }
    if (response.status === (method === 'POST' ? 201 : 200)) {
      const project = readProject((await response.json())?.data, id)
      if (project) return { project: displayProject(project) }
    }
  } catch {
    // A lost response cannot confirm whether a write succeeded. Never repeat it automatically.
  }
  return { error: 'unavailable' }
}

export const createProject = (token, values, signal) =>
  projectRequest('POST', token, signal, undefined, values)
export const fetchProject = (token, id, signal) => projectRequest('GET', token, signal, id)
export const updateProject = (token, { id, revision }, values, signal) =>
  projectRequest('PATCH', token, signal, id, { ...values, revision })
export const deleteProject = (token, id, signal) => projectRequest('DELETE', token, signal, id)

const jsonBody = (fields) => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(fields),
})

// Both sides of the development proxy accept only the public identity and opaque token.
export function readSession(data) {
  const { user, token } = data ?? {}
  if (typeof token !== 'string' || !/^[a-zA-Z0-9_-]{32}$/.test(token)) return null
  if (
    !['id', 'name', 'email'].every((key) => typeof user?.[key] === 'string' && user[key].trim())
  ) {
    return null
  }
  return { user: { id: user.id, name: user.name, email: user.email }, token }
}

const sessionKey = 'autocode.session.v1'
const sessionLifetime = 3600000

export function clearStoredSession() {
  try {
    globalThis.sessionStorage.removeItem(sessionKey)
  } catch {
    // Storage may be disabled. React still clears its copy.
  }
}

export function storeSession(account) {
  const session = readSession(account)
  if (!session) return clearStoredSession()
  try {
    globalThis.sessionStorage.setItem(
      sessionKey,
      JSON.stringify({ ...session, expiresAt: account.expiresAt }),
    )
  } catch {
    // Sign-in still works in memory if the browser blocks storage.
    clearStoredSession()
  }
}

export function readStoredSession() {
  try {
    const value = globalThis.sessionStorage.getItem(sessionKey)
    if (value === null) return null
    const data = JSON.parse(value)
    const session = readSession(data)
    const expiresAt = data?.expiresAt
    const now = Date.now()
    if (
      session &&
      Number.isSafeInteger(expiresAt) &&
      expiresAt > now &&
      expiresAt <= now + sessionLifetime
    ) {
      return { ...session, expiresAt }
    }
  } catch {
    // Ignore inaccessible or malformed data.
  }
  clearStoredSession()
  return null
}

export async function signIn({ email, password }, signal) {
  // Start the local hour before sending credentials so a slow response cannot extend it.
  const expiresAt = Date.now() + sessionLifetime
  try {
    const response = await post(
      '/api/auth/login',
      jsonBody({ email: email.trim(), password }),
      signal,
    )
    if (response.status === 401) return 'rejected'
    if (response.status === 400) return 'invalid'
    if (response.status === 404) return 'missing-route'
    if (response.status === 200) {
      const session = readSession((await response.json())?.data)
      if (session) return { ...session, expiresAt }
    }
  } catch {
    // Keep network and parser errors out of the form.
  }
  return 'unavailable'
}

export async function signOut(token) {
  try {
    const response = await post('/api/auth/logout', {
      headers: { Authorization: 'Bearer ' + token },
    })
    if (response.status === 204) return 'signed-out'
    if (response.status === 401) return 'expired'
  } catch {
    // The caller clears local state even when revocation is unconfirmed.
  }
  return 'unconfirmed'
}

export async function registerAccount({ name, email, password }, signal) {
  try {
    const response = await post(
      '/api/auth/register',
      jsonBody({ name: name.trim(), email: email.trim(), password }),
      signal,
    )
    if (response.status === 201 && (await response.json())?.created === true) return 'created'
    if (response.status === 409) return 'duplicate'
    if (response.status === 400) return 'invalid'
    if (response.status === 404) return 'missing-route'
  } catch {
    // Registration may have succeeded. Never retry a submission automatically.
  }
  return 'unconfirmed'
}

export async function checkHealth(signal) {
  try {
    const response = await request('/api/health', {}, signal, 5000)
    return response.status === 200 && (await response.json())?.status === 'ok'
  } catch {
    return false
  }
}
