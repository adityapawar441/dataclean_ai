import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import { ApiError } from '../middleware/errorHandler.js'
import { clearSession, issueSession } from '../utils/session.js'

const hashCost = 12

export async function register(req, res) {
  const { name, email, password } = req.body
  const passwordHash = await bcrypt.hash(password, hashCost)
  // A unique database index also handles simultaneous sign-ups with the same email.
  const user = await User.create({ name, email, passwordHash, lastLogin: new Date() })
  issueSession(res, user)
  res.status(201).json({ success: true, user: user.publicProfile() })
}

export async function login(req, res) {
  const { email, password } = req.body
  const user = await User.findOne({ email }).select('+passwordHash')
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, 'Incorrect email or password.')
  }

  user.lastLogin = new Date()
  await user.save()
  issueSession(res, user)
  res.json({ success: true, user: user.publicProfile() })
}

export function getProfile(req, res) {
  res.json({ success: true, user: req.user.publicProfile() })
}

export async function updateProfile(req, res) {
  const { name, email } = req.body
  if (name !== undefined) req.user.name = name
  if (email !== undefined) req.user.email = email
  await req.user.save()
  getProfile(req, res)
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body
  const user = await User.findOne({
    _id: req.user.id,
    sessionVersion: req.user.sessionVersion,
  }).select('+passwordHash')
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new ApiError(400, 'The current password is incorrect.')
  }

  user.passwordHash = await bcrypt.hash(newPassword, hashCost)
  user.sessionVersion += 1
  await user.save()
  issueSession(res, user)
  res.json({ success: true, message: 'Password changed.' })
}

export async function logout(req, res) {
  // Revoke previously issued tokens, including copies of the current cookie.
  req.user.sessionVersion += 1
  await req.user.save()
  clearSession(res)
  res.json({ success: true, message: 'Signed out.' })
}
