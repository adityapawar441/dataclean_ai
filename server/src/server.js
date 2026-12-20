import app from './app.js'
import { authConfigured, config } from './config/env.js'
import { connectDatabase, disconnectDatabase } from './config/database.js'

const server = app.listen(config.port)

server.once('listening', () => {
  console.log(`DataClean API listening on http://localhost:${config.port}`)

  if (!authConfigured) {
    console.warn('Set a random JWT_SECRET (at least 32 characters) and JWT_EXPIRES_IN (such as 7d) in server/.env.')
  }
  if (!config.mongoUri) {
    console.warn('Set MONGO_URI in server/.env to enable authentication. The health endpoint remains available.')
    return
  }

  connectDatabase(config.mongoUri).catch((error) => {
    console.error(`MongoDB connection failed (${error.name}). Check MONGO_URI and database access.`)
  })
})

server.on('error', (error) => {
  console.error(`HTTP server error on port ${config.port}: ${error.code}`)
  process.exitCode = 1
})

let shuttingDown = false

function shutdown(signal) {
  if (shuttingDown) return
  shuttingDown = true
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
