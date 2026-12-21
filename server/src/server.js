import app from './app.js'
import { authConfigured, config } from './config/env.js'
import { connectDatabase, disconnectDatabase } from './config/database.js'

const server = app.listen(config.port)
let databaseRetry

async function connectWithRetry() {
  if (shuttingDown) return
  try {
    await connectDatabase(config.mongoUri)
    console.log('MongoDB connected')
  } catch (error) {
    const causes = [...(error.reason?.servers?.values() ?? [])]
      .map(({ error: cause }) => `${cause?.name ?? 'Unknown'}:${cause?.cause?.code ?? cause?.code ?? 'unknown'}`)
      .join(', ')
    console.error(`MongoDB connection failed (${error.name}; ${causes}). Check MONGO_URI and database access. Retrying in 10 seconds.`)
    databaseRetry = setTimeout(connectWithRetry, 10000)
  }
}

server.once('listening', () => {
  console.log(`DataClean API listening on http://localhost:${config.port}`)

  if (!authConfigured) {
    console.warn('Set a random JWT_SECRET (at least 32 characters) and JWT_EXPIRES_IN (such as 7d) in server/.env.')
  }
  if (!config.mongoUri) {
    console.warn('Set MONGO_URI in server/.env to enable authentication. The health endpoint remains available.')
    return
  }

  connectWithRetry()
})

server.on('error', (error) => {
  console.error(`HTTP server error on port ${config.port}: ${error.code}`)
  process.exitCode = 1
})

let shuttingDown = false

function shutdown(signal) {
  if (shuttingDown) return
  shuttingDown = true
  clearTimeout(databaseRetry)
  console.log(`Received ${signal}. Shutting down DataClean.`)

  setTimeout(() => {
    console.error('Shutdown timed out')
    process.exit(1)
  }, 10000).unref()

  server.close(async () => {
    try {
      await disconnectDatabase()
    } catch (error) {
      console.error(`MongoDB shutdown failed (${error.name})`)
      process.exitCode = 1
    }
  })
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
