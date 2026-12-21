import { rateLimit } from 'express-rate-limit'
import { isObjectIdOrHexString } from 'mongoose'
import { authConfigured, config } from '../config/env.js'
import { getDatabaseStatus } from '../config/database.js'
import User from '../models/User.js'
import { clearSession, cookieName, verifySession } from '../utils/session.js'
import { ApiError } from './errorHandler.js'

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  validate: { forwardedHeader: false },
  message: { success: false, message: 'Too many attempts. Try again in 15 minutes.' },
})

export function authGuard(req, res, next) {
  res.set('Cache-Control', 'no-store')

  // Browsers must preflight this custom header. Only the configured client gets CORS approval.
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.get('Origin')
    if ((origin && origin !== config.clientUrl) || req.get('X-Requested-With') !== 'XMLHttpRequest') {
      throw new ApiError(403, 'Request origin or CSRF header rejected.')
    }
  }

  if (!authConfigured || getDatabaseStatus() !== 'connected') {
    throw new ApiError(503, 'Authentication is unavailable. Please try again shortly.')
  }

  next()
}

export async function requireAuth(req, res, next) {
  const token = req.cookies[cookieName]
  if (!token) throw new ApiError(401, 'Please sign in to continue.')

  let claims
  try {
    claims = verifySession(token)
  } catch {
    clearSession(res)
    throw new ApiError(401, 'Your session has expired. Please sign in again.')
  }

  const user = isObjectIdOrHexString(claims.sub) ? await User.findById(claims.sub) : null
  if (!user || user.sessionVersion !== claims.version || !claims.exp) {
    clearSession(res)
    throw new ApiError(401, 'Your session is no longer valid. Please sign in again.')
  }
  req.user = user
  next()
}
