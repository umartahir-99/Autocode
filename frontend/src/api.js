function post(path, options, signal) {
  const timeout = globalThis.AbortSignal.timeout(12000)
  return globalThis.fetch(path, {
    method: 'POST',
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: signal ? globalThis.AbortSignal.any([signal, timeout]) : timeout,
    ...options,
  })
}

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

export async function signIn({ email, password }, signal) {
  // Start the local hour before sending credentials so a slow response cannot extend it.
  const expiresAt = Date.now() + 3600000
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
    const response = await globalThis.fetch('/api/health', {
      method: 'GET',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: globalThis.AbortSignal.any([signal, globalThis.AbortSignal.timeout(5000)]),
    })
    return response.status === 200 && (await response.json())?.status === 'ok'
  } catch {
    return false
  }
}
