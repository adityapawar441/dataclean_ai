import { jest } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import Dataset from '../src/models/Dataset.js'
import { connectDatabase, disconnectDatabase } from '../src/config/database.js'
import { periods } from '../src/services/dashboard.js'
import { startTestDatabase } from './testDatabase.js'

jest.setTimeout(120000)
let mongo, owner, other
const routes = ['summary', 'quality-trend', 'issues', 'recent-datasets']
const day = 86400000
const ago = days => new Date(Date.now() - days * day)

async function register(email) {
  const response = await request(app).post('/api/auth/register')
    .set('X-Requested-With', 'XMLHttpRequest')
    .send({ email, name: 'Test User', password: 'DashboardTest42' }).expect(201)
  return { id: response.body.user.id, cookie: response.headers['set-cookie'][0].split(';')[0] }
}

function get(route, filters = {}, user = owner) {
  return request(app).get('/api/dashboard/' + route).query(filters).set('Cookie', user.cookie)
}

beforeAll(async () => {
  mongo = await startTestDatabase()
  await connectDatabase(mongo.getUri())
  owner = await register('owner@example.com')
  other = await register('other@example.com')
  const base = { userId: owner.id, fileSize: 512, columnCount: 5, rowCount: 10 }
  const issueSummary = { missingValues: 2, duplicateRows: 1, invalidFormats: 0, typeMismatches: 3 }
  await Dataset.insertMany([
    ...[0, 49.99, 50, 74.99, 75, 89.99, 90, 100].map((qualityScore, i) => ({
      ...base, originalName: 'File[' + i + '].csv', qualityScore, issueSummary,
      status: i === 7 ? 'cleaned' : 'analyzed',
      analyzedAt: ago(i < 4 ? 1 : 10),
      createdAt: ago(i === 0 ? 45 : i < 4 ? 2 : 10),
    })),
    { ...base, originalName: 'Pending.csv', createdAt: ago(1) },
    { ...base, originalName: 'Failed.csv', status: 'failed', createdAt: ago(100) },
    { ...base, originalName: 'Processing.csv', status: 'processing', createdAt: ago(2) },
  ])
})

afterAll(async () => {
  await disconnectDatabase()
  await mongo?.stop()
})

it.each(routes)('requires a session and rejects ownership overrides for %s', async route => {
  await request(app).get('/api/dashboard/' + route).expect(401)
  await get(route, { userId: owner.id }, other).expect(400)
  await get(route, { range: '1y' }).expect(400)
})

it('returns empty metrics and no records for another account', async () => {
  const [summary, trend, issues, recent] = await Promise.all(routes.map(route => get(route, {}, other).expect(200)))
  expect(summary.body.data).toMatchObject({ totalDatasets: 0, totalRecords: 0, totalIssues: 0, averageQualityScore: null })
  expect(trend.body.data).toEqual([])
  expect(issues.body.data).toMatchObject({ total: 0, summaries: 0 })
  expect(recent.body.data).toMatchObject({ total: 0, items: [] })
})

it('classifies all four score bands and excludes unfinished datasets', async () => {
  const { body: { data } } = await get('summary').expect(200)
  expect(data).toMatchObject({
    totalDatasets: 11, totalRecords: 110, totalIssues: 48, analyzed: 8, previous: null,
    breakdown: { excellent: 2, good: 2, fair: 2, poor: 2 },
  })
  expect(data.averageQualityScore).toBeCloseTo(529.97 / 8)
})

it('uses upload dates and completed analysis dates independently', async () => {
  const { body: { data } } = await get('summary', { range: '7d' }).expect(200)
  expect(data).toMatchObject({ totalDatasets: 5, totalRecords: 50, analyzed: 4, totalIssues: 24 })
  expect(data.previous).toMatchObject({ totalDatasets: 4, analyzed: 4 })
  expect((await get('summary', { range: '30d' })).body.data.totalDatasets).toBe(9)
  expect((await get('summary', { range: '90d' })).body.data.totalDatasets).toBe(10)
  expect(periods('7d', new Date('2026-12-01T15:00:00Z')).current.$gte.toISOString()).toBe('2026-11-25T00:00:00.000Z')
})

it('averages each UTC day in chronological order and counts each summary once', async () => {
  const { body: { data } } = await get('quality-trend').expect(200)
  expect(data.map(point => point.count)).toEqual([4, 4])
  expect(data[0].date < data[1].date).toBe(true)
  expect(data[1].score).toBeCloseTo(174.98 / 4)
  expect((await get('quality-trend', { range: '7d' })).body.data).toEqual([data[1]])
  const issues = await get('issues', { range: '7d' }).expect(200)
  expect(issues.body.data).toEqual({
    total: 24, summaries: 4,
    counts: { missingValues: 8, duplicateRows: 4, invalidFormats: 0, typeMismatches: 12 },
  })
})

it('excludes unscored analyses from bands, trends and averages', async () => {
  await Dataset.create({ userId: other.id, originalName: 'older.csv', fileSize: 20, columnCount: 1, rowCount: 2,
    status: 'analyzed', analyzedAt: ago(1) })
  const data = (await get('summary', {}, other)).body.data
  expect(data).toMatchObject({ analyzed: 1, averageQualityScore: null, breakdown: { poor: 0 } })
  expect((await get('quality-trend', {}, other)).body.data).toEqual([])
})

it('sorts and paginates five records at a time, with literal case-insensitive search', async () => {
  const filters = { sort: 'originalName', order: 'asc' }
  const pages = await Promise.all([1, 2, 3].map(page => get('recent-datasets', { ...filters, page }).expect(200)))
  expect(pages.map(page => page.body.data.items.length)).toEqual([5, 5, 1])
  const items = pages.flatMap(page => page.body.data.items)
  expect(new Set(items.map(row => row._id)).size).toBe(11)
  expect(items[0].originalName).toBe('Failed.csv')
  expect(items[0].qualityScore).toBeNull()
  expect(items[0]).not.toHaveProperty('userId')
  const filtered = await get('recent-datasets', { search: 'FILE[2]' }).expect(200)
  expect(filtered.body.data.total).toBe(1)
  expect((await get('recent-datasets', { range: '7d' })).body.data.total).toBe(5)
  await get('recent-datasets', { sort: 'userId' }).expect(400)
  await get('recent-datasets', { page: '0' }).expect(400)
})
