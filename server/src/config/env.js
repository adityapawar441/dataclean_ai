import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({
    path: fileURLToPath(new URL('../../.env', import.meta.url)),
    quiet: true,
  })
}

function positive(value, fallback) {
  const number = Number(value)
  return Number.isSafeInteger(number) && number > 0 ? number : fallback
}

export const config = {
  storageDir: resolve(process.env.UPLOAD_DIR || join(homedir(), '.dataclean', 'uploads')),
  csv: {
    maxFileSizeMB: positive(process.env.MAX_FILE_SIZE_MB, 10),
    maxRows: positive(process.env.MAX_CSV_ROWS, 100000),
    maxColumns: positive(process.env.MAX_CSV_COLUMNS, 200),
  },
  port: Number(process.env.PORT || 5000),
  environment: process.env.NODE_ENV || 'development',
  clientUrl: new URL(process.env.CLIENT_URL || 'http://localhost:5173').origin,
  mongoUri: process.env.MONGO_URI?.trim(),
  jwtSecret: process.env.JWT_SECRET?.trim(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
}

export const authConfigured = Boolean(
  config.jwtSecret?.length >= 32 && /^[1-9]\d{0,3}[smhd]$/.test(config.jwtExpiresIn),
)
