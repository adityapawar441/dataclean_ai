import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'

export const cookieName = 'dataclean_session'
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.environment === 'production',
  path: '/api',
}

export function issueSession(res, user) {
  const token = jwt.sign({ version: user.sessionVersion }, config.jwtSecret, {
    subject: user.id,
    issuer: 'dataclean',
    algorithm: 'HS256',
    expiresIn: config.jwtExpiresIn,
  })
  const { exp } = jwt.decode(token)
  res.cookie(cookieName, token, { ...cookieOptions, expires: new Date(exp * 1000) })
}

export function clearSession(res) {
  res.clearCookie(cookieName, cookieOptions)
}

export function verifySession(token) {
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], issuer: 'dataclean' })
}
