import { json } from 'node:stream/consumers'
import { defineConfig } from 'vite'
import { readSession } from './src/api.js'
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

export async function proxyApi(req, res, next) {
  if (!req.url.startsWith('/api/')) return next()
  res.setHeader('Cache-Control', 'no-store')
  if (authPaths.includes(req.url)) {
    try {
      return await proxyAuth(req, res)
    } catch {
      return res.writeHead(503).end()
    }
  }
  if (req.url !== '/api/health') return res.writeHead(404).end()
  if (req.method !== 'GET') return res.writeHead(405, { Allow: 'GET' }).end()
  if (req.headers['transfer-encoding'] || Number(req.headers['content-length'])) {
    return res.writeHead(400).end()
  }

  try {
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
