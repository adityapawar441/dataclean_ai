import { jest } from '@jest/globals'
import { randomUUID } from 'node:crypto'
import { Types } from 'mongoose'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import request from 'supertest'
import app from '../src/app.js'
import Dataset from '../src/models/Dataset.js'
import { Analysis, Issue } from '../src/models/Analysis.js'
import { config } from '../src/config/env.js'
import { connectDatabase, disconnectDatabase } from '../src/config/database.js'
import { startTestDatabase } from './testDatabase.js'
import { readCsv } from '../../shared/csv.mjs'
import { columnSampler } from '../src/services/inferColumns.js'
import { importFile } from '../src/services/datasetFiles.js'

jest.setTimeout(15000)
let mongo, directory, cookie, other
const base = '/api/datasets'
const csrf = { 'X-Requested-With': 'XMLHttpRequest' }
const csv = '\ufeffID,Name,Note,Email,Zip\r\n001,"Lee, Kai","said ""hi""",bad-email,01234\r\n002,Mo,"first\nsecond",,12345\r\n002,Mo,"first\nsecond",,12345'

async function register(email) {
  const response = await request(app).post('/api/auth/register').set(csrf)
    .send({ name: 'Upload Test', email, password: 'CsvTest123!' }).expect(201)
  return response.headers['set-cookie'][0].split(';')[0]
}

function send(data, name = 'input.csv') {
  return request(app).post(base + '/upload').set(csrf).set('Cookie', cookie)
    .attach('file', Buffer.from(data), { filename: name, contentType: 'application/octet-stream' })
}
const get = (path, auth = cookie) => request(app).get(base + path).set('Cookie', auth)
const remove = (id, auth = cookie) => request(app).delete(base + '/' + id).set(csrf).set('Cookie', auth)
const analyze = (id, auth = cookie) => request(app).post(base + '/' + id + '/analyze').set(csrf).set('Cookie', auth)
const dashboard = route => request(app).get('/api/dashboard/' + route).set('Cookie', cookie)

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'dataclean-test-'))
  config.storageDir = directory
  mongo = await startTestDatabase()
  await connectDatabase(mongo.getUri())
  cookie = await register('upload@example.com')
  other = await register('other@example.com')
}, 120000)

afterAll(async () => {
  await disconnectDatabase()
  await mongo?.stop()
  if (directory) await rm(directory, { recursive: true, force: true })
})

it('preserves BOM bytes, leading zeros, blank cells, quoted commas, multiline cells and duplicate records', async () => {
  const response = await send(csv, 'customers.CSV').expect(201)
  const id = response.body.data._id
  const doc = await Dataset.findById(id).select('+storageReference +previewRows')
  expect(await readFile(join(directory, doc.storageReference), 'utf8')).toBe(csv)
  expect(doc.previewRows).toHaveLength(3)
  const details = await get('/' + id).expect(200)
  expect(details.body.data).toMatchObject({ rowCount: 3, columnCount: 5, status: 'uploaded', qualityScore: null })
  expect(details.body.data.columnNames).toEqual(['ID', 'Name', 'Note', 'Email', 'Zip'])
  expect(details.body.data.columnTypes[0].type).toBe('String')
  const preview = await get('/' + id + '/preview').expect(200)
  const { rows } = preview.body.data
  expect(rows[0].cells).toEqual(['001', 'Lee, Kai', 'said "hi"', 'bad-email', '01234'])
  expect(rows[1].cells).toEqual(['002', 'Mo', 'first\nsecond', '', '12345'])
  expect(rows[2].cells).toEqual(rows[1].cells)
  const listing = await get('?search=CUSt&status=uploaded&sort=fileSize').expect(200)
  expect(listing.body.data.total).toBe(1)
  for (const res of [response, details, preview, listing]) {
    expect(res.text).not.toContain('storageReference')
    expect(res.text).not.toContain(doc.storageReference)
  }
  expect((await get('', other)).body.data.total).toBe(0)
  await get('/' + id, other).expect(404)
  await get('/' + id + '/preview', other).expect(404)
  await remove(id, other).expect(404)
  const summary = () => request(app).get('/api/dashboard/summary').set('Cookie', cookie)
  expect((await summary()).body.data).toMatchObject({ totalDatasets: 1, totalRecords: 3, averageQualityScore: null })
  await remove(id).expect(200)
  expect(await readdir(directory)).toEqual([])
  expect((await summary()).body.data.totalDatasets).toBe(0)
  await get('/' + id).expect(404)
})

it.each([';', '\t'])('supports delimiter %j, paged search and formula-like text', async delimiter => {
  const lines = Array.from({ length: 53 }, (_, i) => [i, '=SUM(A1:A3)', 'item-' + i].join(delimiter))
  const { body } = await send([['id', 'text', 'label'].join(delimiter), ...lines].join('\n')).expect(201)
  const path = '/' + body.data._id + '/preview'
  const page = await get(path + '?page=3&limit=25').expect(200)
  expect(page.body.data.rows).toHaveLength(3)
  expect(page.body.data.rows[0]).toEqual({ index: 51, cells: ['50', '=SUM(A1:A3)', 'item-50'] })
  expect((await get(path + '?search=ITEM-3&limit=10&page=2')).body.data.total).toBe(11)
  await get(path + '?limit=999').expect(400)
  await remove(body.data._id).expect(200)
})

it('blocks unauthenticated uploads, missing files, extra files and invalid IDs', async () => {
  await request(app).post(base + '/upload').set(csrf).attach('file', Buffer.from(csv), 'a.csv').expect(401)
  await request(app).post(base + '/upload').set(csrf).set('Cookie', cookie).expect(400)
  await send(csv).attach('file', Buffer.from(csv), 'second.csv').expect(400)
  await get('/invalid').expect(400)
  await get('?userId=another').expect(400)
  expect(await readdir(directory)).toEqual([])
})

it.each([
  ['empty', '', 400],
  ['unsupported extension', csv, 415, 'test.txt'],
  ['overlong filename', csv, 400, 'a'.repeat(252) + '.csv'],
  ['renamed PDF', '%PDF-1.7\ncontents', 400],
  ['headers only', 'a,b\n', 400],
  ['empty header', 'a,,b\n1,2,3', 400],
  ['duplicate header', 'a, A\n1,2', 400],
  ['uneven rows', 'a,b\n1,2\n3', 400],
  ['unclosed quote', 'a,b\n1,"b', 400],
  ['stray quote', 'a,b\n1,h"i"', 400],
  ['binary', 'a,b\nx,\0', 400],
  ['invalid UTF-8', Buffer.from([97, 10, 255]), 400],
  ['oversized', Buffer.alloc(10 * 1024 ** 2 + 1), 413],
  ['column limit', Array.from({ length: 201 }, (_, i) => i).join(',') + '\n1', 400],
  ['row limit', 'header\n' + '1\n'.repeat(100001), 400],
])('rejects %s without leaving a file', async (_, data, status, name = 'input.csv') => {
  const response = await send(data, name).expect(status)
  expect(response.body.success).toBe(false)
  expect(await readdir(directory)).toEqual([])
})

it('accepts a CSV at the inclusive 10 MB boundary', async () => {
  const record = 'a'.repeat(1023) + '\n'
  const response = await send('x'.repeat(1023) + '\n' + record.repeat(10239)).expect(201)
  await remove(response.body.data._id).expect(200)
})

it('discards a cancelled upload before saving metadata', async () => {
  const path = join(directory, 'cancelled')
  await writeFile(path, csv)
  const controller = new AbortController()
  const saving = importFile({ path }, null, controller.signal)
  controller.abort()
  await expect(saving).rejects.toMatchObject({ name: 'AbortError' })
  expect(await readdir(directory)).toEqual([])
})

it('keeps the CSV if cancellation cannot roll back its metadata', async () => {
  const filename = randomUUID(), userId = new Types.ObjectId()
  const file = { filename, originalname: 'cancelled.csv', path: join(directory, filename), size: Buffer.byteLength(csv) }
  await writeFile(file.path, csv)
  const controller = new AbortController()
  const create = Dataset.create.bind(Dataset)
  jest.spyOn(Dataset, 'create').mockImplementationOnce(async data => {
    const saved = await create(data)
    controller.abort()
    return saved
  })
  jest.spyOn(Dataset, 'deleteOne').mockRejectedValueOnce(new Error('Rollback failed'))
  try {
    await expect(importFile(file, userId, controller.signal)).rejects.toThrow('Rollback failed')
    expect(await Dataset.exists({ userId, storageReference: filename })).toBeTruthy()
    expect(await readFile(file.path, 'utf8')).toBe(csv)
  } finally {
    jest.restoreAllMocks()
    await Dataset.deleteOne({ userId })
    await rm(file.path, { force: true })
  }
})

it('cleans up when metadata insertion fails and restores the file if deletion fails', async () => {
  const failure = Object.assign(new Error('private'), { name: 'MongoNetworkError' })
  jest.spyOn(Dataset, 'create').mockRejectedValueOnce(failure)
  await send(csv).expect(503)
  expect(await readdir(directory)).toEqual([])
  const id = (await send(csv).expect(201)).body.data._id
  jest.spyOn(Dataset, 'deleteOne').mockRejectedValueOnce(failure)
  await remove(id).expect(503)
  await get('/' + id + '/preview').expect(200)
  await remove(id).expect(200)
  expect(await readdir(directory)).toEqual([])
  jest.restoreAllMocks()
})

it('protects, publishes, filters, safely reruns and deletes complete analyses', async () => {
  const source = 'id,email\n' + '001,broken\n'.repeat(12)
  const id = (await send(source).expect(201)).body.data._id
  const path = '/' + id + '/'
  const post = auth => analyze(id, auth)
  await request(app).post(base + path + 'analyze').set(csrf).expect(401)
  await post(other).expect(404)
  await post().send({ userId: id }).expect(400)
  await get(path + 'issues').expect(404)
  const first = (await post().expect(200)).body.data
  expect(first).toMatchObject({ errorCount: 23, warnings: 2, affectedRows: 12, status: 'completed' })
  for (const endpoint of ['analysis', 'columns', 'issues']) {
    await get(path + endpoint, other).expect(404)
    await request(app).get(base + path + endpoint).expect(401)
    await get(path + endpoint + '?userId=x').expect(400)
  }
  await get(path + 'issues?limit=999').expect(400)
  expect((await get(path + 'issues?issueType=duplicate&page=2')).body.data.items[0]).toMatchObject({ row: 12, originalRow: 1 })
  expect((await get(path + 'issues?severity=error&column=2&search=broken')).body.data.total).toBe(12)
  expect((await get(path + 'issues?issueType=invalidFormats')).body.data.total).toBe(12)
  expect((await get(path + 'columns?search=email')).body.data.items[0]).toMatchObject({ column: 2, uniqueCount: 1 })
  const summary = await request(app).get('/api/dashboard/summary').set('Cookie', cookie)
  expect(summary.body.data).toMatchObject({ totalIssues: 25, averageQualityScore: 52.08, analyzed: 1, breakdown: { fair: 1 } })
  expect((await get('/' + id)).body.data).toMatchObject({ status: 'analyzed', qualityScore: 52.08, grade: 'Fair' })
  const insert = Issue.insertMany.bind(Issue)
  const started = Promise.withResolvers(), resume = Promise.withResolvers()
  jest.spyOn(Issue, 'insertMany').mockImplementationOnce(async rows => {
    await insert(rows)
    started.resolve()
    await resume.promise
    throw Object.assign(new Error(), { name: 'MongoNetworkError' })
  })
  const rerun = post().expect(503).then(response => response)
  try {
    await started.promise
    expect((await get('/' + id)).body.data).toMatchObject({ status: 'processing', analysisId: first._id, qualityScore: 52.08 })
    expect((await get(path + 'analysis')).body.data).toMatchObject({ status: 'processing', _id: first._id })
    expect((await get(path + 'issues')).body.data.total).toBe(25)
    expect((await dashboard('summary')).body.data).toMatchObject({ totalIssues: 25, analyzed: 1 })
    await post().expect(409)
    await remove(id).expect(409)
  } finally {
    resume.resolve()
    jest.restoreAllMocks()
    await rerun
  }
  expect((await get(path + 'analysis')).body.data._id).toBe(first._id)
  expect(await Issue.countDocuments({ datasetId: id })).toBe(25)
  await post().expect(200)
  expect(await Analysis.countDocuments({ datasetId: id })).toBe(2)
  expect(await Issue.countDocuments({ datasetId: id })).toBe(50)
  const doc = await Dataset.findById(id).select('+storageReference')
  expect(await readFile(join(directory, doc.storageReference), 'utf8')).toBe(source)
  await remove(id).expect(200)
  expect(await Analysis.countDocuments({ datasetId: id })).toBe(0)
  expect(await Issue.countDocuments({ datasetId: id })).toBe(0)
})

it('distinguishes an unchecked upload from a completed analysis with zero findings', async () => {
  const id = (await send('id,amount\n001,10\n002,15').expect(201)).body.data._id
  const path = '/' + id + '/'
  expect((await get(path + 'analysis')).body.data).toEqual({ status: 'uploaded' })
  await get(path + 'columns').expect(404)
  await request(app).post(base + path + 'analyze').set('Cookie', cookie).expect(403)
  await analyze(id).query({ userId: id }).expect(400)
  const report = (await analyze(id).expect(200)).body.data
  expect(report).toMatchObject({ status: 'completed', affectedRows: 0, warnings: 0, errorCount: 0 })
  expect((await get(path + 'issues')).body.data).toMatchObject({ total: 0, items: [], pages: 0 })
  expect((await dashboard('issues')).body.data).toMatchObject({ summaries: 1, total: 0 })
  expect((await dashboard('quality-trend')).body.data).toMatchObject([{ score: 100, count: 1 }])
  const unset = { qualityScore: 1, grade: 1, breakdown: 1, calculationVersion: 1, columnQuality: 1 }
  await Dataset.updateOne({ _id: id }, { $unset: unset })
  await Analysis.updateOne({ datasetId: id }, { $unset: unset }, { timestamps: false })
  await get(path + 'analysis', other).expect(404)
  expect((await Dataset.findById(id)).qualityScore).toBeNull()
  expect((await dashboard('summary')).body.data.averageQualityScore).toBe(100)
  expect((await get(path + 'analysis')).body.data).toMatchObject({
    qualityScore: 100, grade: 'Excellent', calculationVersion: 1, updatedAt: report.updatedAt,
  })
  expect((await get(path + 'columns')).body.data.items[0].qualityScore).toBe(100)
  await remove(id).expect(200)
})

it('includes all warning categories in filtered results and the dashboard without counting constant columns as rows', async () => {
  const source = 'city,country,amount\nPune,IN,1\n pune ,IN,2\nPune,IN,3\nMumbai,IN,4\nDelhi,IN,100'
  const id = (await send(source).expect(201)).body.data._id
  const report = (await analyze(id).expect(200)).body.data
  const counts = { inconsistencies: 2, outliers: 1, constantColumns: 1 }
  expect(report).toMatchObject({ affectedRows: 2, errorCount: 0, warnings: 4, issueSummary: counts })
  expect((await dashboard('issues')).body.data).toMatchObject({ total: 4, counts })
  const issues = '/' + id + '/issues'
  const response = await get(issues + '?severity=warning&column=1&search=PuNe').expect(200)
  expect(response.body.data.items.map(item => item.issueType)).toEqual(['whitespace', 'capitalization'])
  expect((await get(issues + '?issueType=inconsistencies')).body.data.total).toBe(2)
  expect(report.breakdown.consistency.affected).toBe(1)
  expect((await get(issues + '?search=.*')).body.data.total).toBe(0)
  expect((await get(issues + '?issueType=constant')).body.data.items[0]).toMatchObject({ row: null, column: 2 })
  await get(issues + '?severity=bad').expect(400)
  await get(issues + '?column=0').expect(400)
  await get(issues + '?issueType=unknown').expect(400)
  await remove(id).expect(200)
})

it('preserves published findings if MongoDB acknowledges a write too late', async () => {
  const id = (await send('id,email\n001,invalid\n002,a@example.com').expect(201)).body.data._id
  const publish = Dataset.updateOne.bind(Dataset)
  jest.spyOn(Dataset, 'updateOne').mockImplementationOnce(async (...args) => {
    await publish(...args)
    throw Object.assign(new Error(), { name: 'MongoNetworkError' })
  })
  try {
    await analyze(id).expect(503)
  } finally {
    jest.restoreAllMocks()
  }
  expect((await get('/' + id + '/analysis')).body.data).toMatchObject({ status: 'completed', errorCount: 1 })
  expect((await get('/' + id + '/issues')).body.data.total).toBe(1)
  await remove(id).expect(200)
})

it('infers types without changing original values, even across split UTF-8 characters', async () => {
  const data = 'zip,phone,n,m,bool,date,email,mix,empty,name\n001,9876543210,2,3.1,true,2024-02-29,a@example.com,1,,Zoë\n123,1234567890,1,3,no,2025-01-01,x@y.co,txt,,Á'
  const sampler = columnSampler()
  const result = await readCsv([...Buffer.from(data)].map(byte => Uint8Array.of(byte)), config.csv, sampler.observe)
  expect(result.previewRows[0].at(-1)).toBe('Zoë')
  expect(sampler.results().map(col => col.type)).toEqual([
    'String', 'String', 'Integer', 'Decimal', 'Boolean', 'Date', 'Email', 'Mixed', 'Empty', 'String',
  ])
})
