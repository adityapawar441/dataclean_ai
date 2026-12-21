import mongoose from 'mongoose'

export async function connectDatabase(uri) {
  if (!uri) return

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, family: 4 })
}

export function getDatabaseStatus() {
  return mongoose.STATES[mongoose.connection.readyState] ?? 'unknown'
}

export function disconnectDatabase() {
  return mongoose.disconnect()
}
