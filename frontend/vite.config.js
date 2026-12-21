import { json } from 'node:stream/consumers'
import { URLSearchParams } from 'node:url'
import { defineConfig } from 'vite'
import { projectIdPattern, readProject, readProjectPage, readSession } from './src/api.js'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const backend = 'http://127.0.0.1:5000'

const authPaths = ['/api/auth/register', '/api/auth/login', '/api/auth/logout']

function postAuth(path, options) {
  return globalThis.fetch(backend + path, {
    method: 'POST',
    redirect: 'error',
    signal: globalThis.AbortSignal.timeout(10000),
    ...options,
  })
}

async function proxyAuth(req, res) {
  if (req.method !== 'POST') return res.writeHead(405, { Allow: 'POST' }).end()
  const { host, origin } = req.headers
  if (host !== '127.0.0.1:5173' || origin !== 'http://' + host) return res.writeHead(403).end()
  if (req.url === '/api/auth/logout') {
    if (req.headers['transfer-encoding'] || Number(req.headers['content-length'])) {
      return res.writeHead(400).end()
    }
    const authorization = req.headers.authorization
    if (!/^Bearer [a-zA-Z0-9_-]{32}$/.test(authorization)) return res.writeHead(401).end()
    const { status } = await postAuth(req.url, { headers: { Authorization: authorization } })
    return res.writeHead(status === 204 || status === 401 ? status : 503).end()
  }

  const login = req.url === '/api/auth/login'
  const keys = login ? ['email', 'password'] : ['name', 'email', 'password']
  if (req.headers['content-type'] !== 'application/json') return res.writeHead(415).end()
  const length = Number(req.headers['content-length'])
  if (!Number.isInteger(length) || length <= 0) return res.writeHead(400).end()
  if (length > 8192) return res.writeHead(413).end()

  let fields
  try {
    fields = await json(req)
    if (
      Object.keys(fields).length !== keys.length ||
      !keys.every((key) => typeof fields[key] === 'string')
    ) {
      return res.writeHead(400).end()
    }
  } catch {
    return res.writeHead(400).end()
  }

  const upstream = await postAuth(req.url, {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  })
  const result = await upstream.json()
  if (upstream.status === 400) return res.writeHead(400).end()
  if (login) {
    if (upstream.status === 401) return res.writeHead(401).end()
    const data = readSession(result?.data)
    if (upstream.status === 200 && data) {
      return res
        .writeHead(200, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ data }))
    }
  } else {
    // Registration does not sign the user in.
    if (upstream.status === 201 && result?.data?.user?.id) {
      return res.writeHead(201, { 'Content-Type': 'application/json' }).end('{"created":true}')
    }
    if (upstream.status === 409 && result?.error?.code === 'DUPLICATE_EMAIL') {
      return res.writeHead(409).end()
    }
  }
  res.writeHead(503).end()
}

function validProjectFields(input, edit) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false
  const { revision, ...fields } = input
  if (edit ? !Number.isSafeInteger(revision) || revision < 1 : revision !== undefined) return false
  const keys = Object.keys(fields)
  if (!keys.length || (!edit && keys.length !== 3)) return false
  return keys.every((key) => {
    const value = fields[key]
    if (key === 'platform') return ['web', 'mobile'].includes(value)
    if (key !== 'name' && key !== 'requirements') return false
    return (
      typeof value === 'string' &&
      value.trim() &&
      value.trim().length <= (key === 'name' ? 80 : 4000)
    )
  })
}

async function proxyProjects(req, res) {
  const { method, url } = req
  const collection = url === '/api/projects' || url.startsWith('/api/projects?')
  const id = collection ? undefined : url.slice('/api/projects/'.length)
  if (!collection && !projectIdPattern.test(id)) return res.writeHead(404).end()
  const allowed = collection ? ['GET', 'POST'] : ['GET', 'PATCH', 'DELETE']
  if (!allowed.includes(method)) return res.writeHead(405, { Allow: allowed.join(', ') }).end()
  const list = collection && method === 'GET'
  if (collection && !list && url !== '/api/projects') return res.writeHead(400).end()
  const { host, origin, authorization } = req.headers
  if (
    host !== '127.0.0.1:5173' ||
    ((method !== 'GET' || origin !== undefined) && origin !== 'http://' + host)
  ) {
    return res.writeHead(403).end()
  }
  if (!/^Bearer [a-zA-Z0-9_-]{32}$/.test(authorization)) return res.writeHead(401).end()
  if (req.headers['transfer-encoding']) return res.writeHead(400).end()
  const headers = { Authorization: authorization }
  const length = Number(req.headers['content-length'] ?? 0)
  let body
  if (method === 'POST' || method === 'PATCH') {
    if (req.headers['content-type'] !== 'application/json') return res.writeHead(415).end()
    if (!Number.isInteger(length) || length <= 0) return res.writeHead(400).end()
    if (length > 32768) return res.writeHead(413).end()
    try {
      const input = await json(req)
      if (!validProjectFields(input, method === 'PATCH')) return res.writeHead(400).end()
      body = JSON.stringify(input)
      headers['Content-Type'] = 'application/json'
    } catch {
      return res.writeHead(400).end()
    }
  } else if (length !== 0) return res.writeHead(400).end()

  const query = new URLSearchParams(list ? url.slice('/api/projects'.length) : '')
  for (const [key, value] of query) {
    if (
      query.getAll(key).length !== 1 ||
      !['cursor', 'limit'].includes(key) ||
      (key === 'cursor' && (!value || value.length > 128)) ||
      (key === 'limit' && !/^([1-9]\d?|100)$/.test(value))
    )
      return res.writeHead(400).end()
  }
  const path = '/api/projects' + (id ? '/' + id : '') + (query.size ? '?' + query : '')
  const upstream = await globalThis.fetch(backend + path, {
    method,
    headers,
    body,
    redirect: 'error',
    signal: globalThis.AbortSignal.timeout(10000),
  })
  if (upstream.status === 401 || (!list && [400, 404, 409, 413, 422].includes(upstream.status))) {
    return res.writeHead(upstream.status).end()
  }
  if (method === 'DELETE') return res.writeHead(upstream.status === 204 ? 204 : 503).end()
  const status = method === 'POST' ? 201 : 200
  if (upstream.status !== status) return res.writeHead(503).end()
  const result = (await upstream.json())?.data
  const data = list ? readProjectPage(result) : readProject(result, id)
  if (!data) return res.writeHead(503).end()
  return res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify({ data }))
}

export async function proxyApi(req, res, next) {
  if (!req.url.startsWith('/api/')) return next()
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (authPaths.includes(req.url)) return await proxyAuth(req, res)
    if (/^\/api\/projects(?:$|[/?])/.test(req.url)) return await proxyProjects(req, res)
    if (req.url !== '/api/health') return res.writeHead(404).end()
    if (req.method !== 'GET') return res.writeHead(405, { Allow: 'GET' }).end()
    if (req.headers['transfer-encoding'] || Number(req.headers['content-length'])) {
      return res.writeHead(400).end()
    }
    const upstream = await globalThis.fetch(backend + '/api/health', {
      redirect: 'error',
      signal: globalThis.AbortSignal.timeout(4000),
    })
    if (upstream.status === 200 && (await upstream.json())?.status === 'ok') {
      return res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"status":"ok"}')
    }
  } catch {
    // A stopped API is expected when running the frontend on its own.
  }
  res.writeHead(503).end()
}

export default defineConfig({
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    cors: false,
    hmr: false,
    ws: false,
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'local-api',
      configureServer(server) {
        server.middlewares.use(proxyApi)
      },
    },
    {
      name: 'offline-shell',
      apply: 'build',
      // A local file can load classic scripts without a module server.
      transformIndexHtml(html) {
        return html.replace('type="module"', 'defer').replaceAll(' crossorigin', '')
      },
    },
  ],
  build: {
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: {
      output: { format: 'iife' },
      // The offline page uses one classic script. Router helpers cannot rely on ESM metadata.
      transform: {
        define: {
          'import.meta.url': 'document.baseURI',
          'import.meta.resolve': 'undefined',
          'import.meta.hot': 'undefined',
        },
      },
    },
  },
})
