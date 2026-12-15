import console from 'node:console'
import { once } from 'node:events'
import { createServer } from 'node:http'
import process from 'node:process'
import { setTimeout } from 'node:timers'
import { AtlasError, openAtlas } from './atlas.js'

const host = '127.0.0.1'
const port = 5000
const address = host + ':' + port

async function start() {
  const db = await openAtlas()
  const server = createServer((req, res) => {
    if (req.headers.host !== address) {
      res.writeHead(400).end()
      return
    }
    db.app(req, res)
  })

  try {
    server.listen(port, host)
    await once(server, 'listening')
  } catch (error) {
    await db.close()
    throw error
  }
  console.log('AutoCode API ready at http://' + address + '/api (' + db.dbName + ')')

  let stopping = false
  function shutdown() {
    if (stopping) return
    stopping = true
    server.close(async () => {
      try {
        await db.close()
        console.log('AutoCode API and database connection closed.')
      } catch {
        console.error('Could not close the database connection cleanly.')
        process.exitCode = 1
      }
    })
    setTimeout(() => server.closeAllConnections(), 5000).unref()
  }

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

try {
  await start()
} catch (error) {
  if (error.code === 'EADDRINUSE') {
    console.error('Port 5000 is busy. Check the existing API at http://' + address + '/api/health.')
  } else {
    console.error(error instanceof AtlasError ? error.message : 'Could not start the local API.')
  }
  process.exitCode = 1
}
