import request from 'supertest'
import app from '../src/app.js'
import { config } from '../src/config/env.js'

describe('GET /api/health', () => {
  it('reports a live API and a disconnected database without starting MongoDB', async () => {
    const start = Date.now()
    const { body } = await request(app)
      .get('/api/health')
      .expect(200)
      .expect('Content-Type', /json/)
      .expect('Cache-Control', 'no-store')

    expect(body).toEqual({
      success: true,
      message: 'DataClean API is running',
      timestamp: expect.any(String),
      database: 'disconnected',
    })

    const timestamp = new Date(body.timestamp)
    expect(timestamp.toISOString()).toBe(body.timestamp)
    expect(timestamp.getTime()).toBeGreaterThanOrEqual(start)
    expect(timestamp.getTime()).toBeLessThanOrEqual(Date.now())
  })

  it('allows the configured frontend origin and applies Helmet headers', async () => {
    await request(app)
      .get('/api/health')
      .set('Origin', config.clientUrl)
      .expect('Access-Control-Allow-Origin', config.clientUrl)
      .expect('X-Content-Type-Options', 'nosniff')
  })
})

describe('API errors', () => {
  it('keeps health available and fails authentication safely with MongoDB disconnected', async () => {
    await request(app).get('/api/health').expect(200)
    await request(app).post('/api/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({})
      .expect(503, { success: false, message: 'Authentication is unavailable. Please try again shortly.' })
  })

  it('returns a JSON 404 for unknown routes', async () => {
    await request(app)
      .get('/api/missing')
      .expect(404, { success: false, message: 'Route not found' })
  })

  it('handles malformed JSON without echoing the payload or stack trace', async () => {
    await request(app)
      .post('/api/health')
      .type('json')
      .send('{"broken":')
      .expect(400, { success: false, message: 'Invalid JSON body' })
  })
})
