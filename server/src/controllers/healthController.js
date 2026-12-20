import { getDatabaseStatus } from '../config/database.js'

export function getHealth(req, res) {
  res.set('Cache-Control', 'no-store').json({
    success: true,
    message: 'DataClean API is running',
    timestamp: new Date().toISOString(),
    database: getDatabaseStatus(),
  })
}
