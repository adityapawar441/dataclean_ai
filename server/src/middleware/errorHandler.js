import { CsvError } from '../../../shared/csv.mjs'

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function notFound(req, res) {
  res.status(404).json({ success: false, message: 'Route not found' })
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)
  if (res.destroyed) return
  if (error.code === 'ENOENT') {
    return res.status(404).json({ success: false, message: 'Original CSV not found.' })
  }

  if (error.code === 11000) {
    const message = error.keyPattern?.email
      ? 'That email address is already in use.'
      : 'This record already exists. Refresh and try again.'
    return res.status(409).json({ success: false, message })
  }

  if (error.name === 'VersionError') {
    return res.status(409).json({ success: false, message: 'Your account changed. Refresh and try again.' })
  }

  if (error.name?.startsWith('Mongo')) {
    return res.status(503).json({ success: false, message: 'Database unavailable. Please try again shortly.' })
  }

  const status = error.status || 500
  if (status >= 500 && !(error instanceof ApiError)) console.error('Request failed', error.name, status)

  let message = status >= 500 ? 'Internal server error' : 'Invalid request'
  if (error instanceof ApiError || error instanceof CsvError) message = error.message
  if (error.type === 'entity.parse.failed') message = 'Invalid JSON body'
  if (error.type === 'entity.too.large') message = 'Request body too large'

  res.status(status).json({ success: false, message })
}
