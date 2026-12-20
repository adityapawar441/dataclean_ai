import { Router } from 'express'
import {
  register, login, logout, getProfile, updateProfile, changePassword,
} from '../controllers/authController.js'
import { authGuard, authLimiter, requireAuth } from '../middleware/auth.js'
import {
  validate, registerSchema, loginSchema, profileSchema, changePasswordSchema,
} from '../validators/auth.js'
import { cookieName } from '../utils/session.js'

const router = Router()

// Anonymous page loads can check for a session without causing a failed /me request.
router.get('/session', (req, res, next) => {
  if (req.cookies[cookieName]) return next()
  res.set('Cache-Control', 'no-store').json({ success: true, user: null })
})

router.use(authGuard)
router.post('/register', authLimiter, validate(registerSchema), register)
router.post('/login', authLimiter, validate(loginSchema), login)
router.get(['/me', '/session'], requireAuth, getProfile)
router.put('/profile', requireAuth, validate(profileSchema), updateProfile)
router.put('/change-password', authLimiter, requireAuth, validate(changePasswordSchema), changePassword)
router.post('/logout', requireAuth, logout)

export default router
