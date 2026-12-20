import { jest } from '@jest/globals'
import { randomUUID } from 'node:crypto'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import app from '../src/app.js'
import { connectDatabase, disconnectDatabase } from '../src/config/database.js'
import { config } from '../src/config/env.js'
import User from '../src/models/User.js'
import { cookieName } from '../src/utils/session.js'
import { startTestDatabase } from './testDatabase.js'

jest.setTimeout(120000)

let account
let mongo
let user
let cookie

function write(method, path, data, session) {
  const req = request(app)[method](`/api/auth/${path}`)
    .set('Origin', config.clientUrl)
    .set('X-Requested-With', 'XMLHttpRequest')
  if (session) req.set('Cookie', session)
  return req.send(data)
}

function readCookie(response) {
  return response.headers['set-cookie'][0].split(';')[0]
}

beforeAll(async () => {
  mongo = await startTestDatabase()
  await connectDatabase(mongo.getUri())
  await User.init()
})

afterAll(async () => {
  await disconnectDatabase()
  await mongo?.stop()
})

beforeEach(async () => {
  account = { name: 'Test User', email: `${randomUUID()}@example.com`, password: 'SamplePass42!' }
  const result = await write('post', 'register', account).expect(201)
  user = result.body.user
  cookie = readCookie(result)
})

it('reports the live connection and registers a normalized account with a private hash', async () => {
  const health = await request(app).get('/api/health').expect(200)
  expect(health.body.database).toBe('connected')
  const response = await write('post', 'register', {
    ...account, name: '  Another User ', email: '  ANOTHER@example.com ',
  }).expect(201)
  expect(response.body.user).toMatchObject({
    name: 'Another User', email: 'another@example.com', role: 'user',
    createdAt: expect.any(String), updatedAt: expect.any(String),
  })
  expect(response.text).not.toMatch(/password|token|sessionVersion/i)
  const stored = await User.findById(response.body.user.id)
  expect(stored.passwordHash).toBeUndefined()
  const withHash = await User.findById(stored.id).select('+passwordHash')
  expect(await bcrypt.compare(account.password, withHash.passwordHash)).toBe(true)
})

it('rejects a case-insensitive duplicate registration', async () => {
  await write('post', 'register', { ...account, email: account.email.toUpperCase() }).expect(409)
  expect(await User.countDocuments({ email: account.email })).toBe(1)
})

it.each([
  ['invalid email', { email: 'bad-address' }],
  ['weak password', { password: 'password' }],
  ['overlong password in UTF-8', { password: 'Abc12345' + 'é'.repeat(34) }],
  ['role assignment', { role: 'admin' }],
])('rejects registration with %s', async (_, fields) => {
  await write('post', 'register', { ...account, ...fields }).expect(400)
})

it('logs in and sets an expiring HttpOnly cookie without exposing a token', async () => {
  const { email, password } = account
  const res = await write('post', 'login', { email, password }).expect(200)
  expect(res.headers['set-cookie'][0]).toMatch(/Expires=.*HttpOnly; SameSite=Lax/)
  expect(res.headers['access-control-allow-credentials']).toBe('true')
  expect(res.body.user.lastLogin).toBeTruthy()
  expect(res.text).not.toMatch(/password|token|sessionVersion/i)
  await request(app).get('/api/auth/me').set('Cookie', readCookie(res)).expect(200)
})

it('rejects an incorrect password', async () => {
  await write('post', 'login', { email: account.email, password: 'WrongPassword8' }).expect(401)
})

it('protects private reads and writes and permits anonymous session checks', async () => {
  await request(app).get('/api/auth/me').expect(401)
  await write('put', 'profile', { name: 'Another User' }).expect(401)
  await request(app).get('/api/auth/session').expect(200, { success: true, user: null })
})

it('returns the authenticated profile when restoring the session', async () => {
  for (const path of ['me', 'session']) {
    const res = await request(app).get(`/api/auth/${path}`).set('Cookie', cookie).expect(200)
    expect(res.body.user).toEqual(user)
    expect(res.text).not.toMatch(/password|token|sessionVersion/i)
  }
})

it('updates the account and blocks mass assignment', async () => {
  const profile = { name: 'Updated User', email: 'updated@example.com' }
  const res = await write('put', 'profile', profile, cookie).expect(200)
  expect(res.body.user).toMatchObject(profile)
  await write('put', 'profile', { role: 'admin' }, cookie).expect(400)
  expect((await User.findById(user.id)).role).toBe('user')
})

it('requires the current password and rotates the session on change', async () => {
  const { email, password } = account
  const newPassword = 'ReplacementPass97!'
  await write('put', 'change-password', { currentPassword: 'incorrect', newPassword }, cookie).expect(400)
  const res = await write('put', 'change-password', { currentPassword: password, newPassword }, cookie).expect(200)
  await request(app).get('/api/auth/me').set('Cookie', cookie).expect(401)
  await request(app).get('/api/auth/me').set('Cookie', readCookie(res)).expect(200)
  await write('post', 'login', { email, password }).expect(401)
  await write('post', 'login', { email, password: newPassword }).expect(200)
})

it('clears the cookie and invalidates the logged-out session', async () => {
  const res = await write('post', 'logout', {}, cookie).expect(200)
  expect(res.headers['set-cookie'][0]).toContain('Expires=Thu, 01 Jan 1970')
  await request(app).get('/api/auth/me').set('Cookie', cookie).expect(401)
})

it('rejects malformed and expired JWT cookies', async () => {
  const expired = jwt.sign({ version: 0 }, config.jwtSecret, {
    subject: user.id, issuer: 'dataclean', expiresIn: -1,
  })
  for (const token of ['invalid', expired]) {
    await request(app).get('/api/auth/me').set('Cookie', `${cookieName}=${token}`).expect(401)
  }
})

it('rejects missing CSRF headers and foreign origins', async () => {
  await request(app).post('/api/auth/logout').set('Cookie', cookie).expect(403)
  const res = await request(app).post('/api/auth/logout')
    .set('Cookie', cookie)
    .set('Origin', 'https://untrusted.example')
    .set('X-Requested-With', 'XMLHttpRequest')
    .expect(403)
  expect(res.headers['access-control-allow-origin']).toBeUndefined()
})

it('allows credentialed preflights only for the configured UI and limits rejected submissions', async () => {
  const path = '/api/auth/login'
  const allowed = await request(app).options(path).set('Origin',config.clientUrl)
    .set('Access-Control-Request-Method','POST').set('Access-Control-Request-Headers','X-Requested-With').expect(204)
  expect(allowed.headers['access-control-allow-origin']).toBe(config.clientUrl)
  expect(allowed.headers['access-control-allow-credentials']).toBe('true')
  const rejected = await request(app).options(path).set('Origin','https://untrusted.example')
  expect(rejected.headers['access-control-allow-origin']).toBeUndefined()
  const invalid = await write('post','login',{}).expect(400)
  expect(invalid.headers.ratelimit).toContain('limit=15')
  const remaining = Number(invalid.headers.ratelimit.match(/remaining=(\d+)/)[1])
  for (let i=0; i<remaining; i++) await write('post','login',{}).expect(400)
  await write('post','login',{}).expect(429)
})
