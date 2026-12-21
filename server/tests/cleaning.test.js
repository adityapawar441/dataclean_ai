import { jest } from '@jest/globals'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import request from 'supertest'
import app from '../src/app.js'
import Dataset from '../src/models/Dataset.js'
import { Analysis, Issue } from '../src/models/Analysis.js'
import { config } from '../src/config/env.js'
import { connectDatabase, disconnectDatabase } from '../src/config/database.js'
import { startTestDatabase } from './testDatabase.js'

jest.setTimeout(30000)
let mongo, directory, owner, other, id
const base = '/api/datasets'
const csrf = { 'X-Requested-With': 'XMLHttpRequest' }
const csv = '\ufeffid,name,email,amount\r\n001, Lee ,broken,10\r\n002,Alex,a@b.co,\r\n002,Alex,a@b.co,\r\n003,Pat,p@b.co,30'
const path = () => base + '/' + id + '/cleaning/'
const preview = () => request(app).get(path() + 'preview').set('Cookie', owner)
const post = (action, revision, op, user = owner) => request(app).post(path() + action)
  .set(csrf).set('Cookie', user).send({ revision, operation: op })
const edit = { type: 'edit', row: 1, column: 3, value: 'lee@example.com' }

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'cleaning-test-'))
  config.storageDir = directory
  mongo = await startTestDatabase()
  await connectDatabase(mongo.getUri())
  async function register(email) {
    const res = await request(app).post('/api/auth/register').set(csrf)
      .send({ name: 'Cleaning test', email, password: 'CleanTest123!' }).expect(201)
    return res.headers['set-cookie'][0].split(';')[0]
  }
  owner = await register('one@example.com')
  other = await register('two@example.com')
}, 120000)
async function upload(data) {
  const res = await request(app).post(base + '/upload').set(csrf).set('Cookie', owner)
    .attach('file', Buffer.from(data), 'people.csv').expect(201)
  return res.body.data._id
}
beforeEach(async () => { id = await upload(csv) })
afterAll(async () => {
  await disconnectDatabase()
  await mongo?.stop()
  if (directory) await rm(directory, { recursive: true, force: true })
})

it('requires a session, owner, valid operations and a matching revision', async () => {
  await request(app).get(path() + 'preview').expect(401)
  await request(app).get(path() + 'preview').set('Cookie', other).expect(404)
  for (const action of ['apply', 'undo', 'redo', 'reset', 'save']) {
    const op = action === 'apply' ? edit : undefined
    await post(action, 0, op, other).expect(404)
    await request(app).post(path() + action).set(csrf).expect(401)
    await request(app).post(path() + action).set('Cookie', owner).expect(403)
  }
  await post('apply', 0, { ...edit, userId: other }).expect(400)
  await post('apply', 0, { type: 'removeRows', rows: [1,2,3,4] }).expect(400)
  await post('apply', 0, { type: 'rename', column: 1, name: ' NAME ' }).expect(400)
  await post('apply', 0, { type: 'fill', columns: [2], method: 'mean' }).expect(400)
  await post('undo', 0).expect(400)
  await post('save', 0).expect(400)
  const results = await Promise.all([post('apply', 0, edit), post('apply', 0, edit)])
  expect(results.map(r => r.status).sort()).toEqual([200,409])
  await post('reset', 0).expect(409)
})

it('restores history, discards branched redo and resets without modifying the source', async () => {
  const initial = (await preview().expect(200)).body.data
  expect(initial.rows[0].issues[3]).toContain('email')
  expect(initial.rows[2].issues[0]).toContain('duplicate')
  await post('apply', 0, edit).expect(200)
  expect((await preview()).body.data.rows[0].originals).toEqual({ 3: 'broken' })
  expect((await post('undo', 1).expect(200)).body.data.after).toEqual(initial.after)
  expect((await post('redo', 2).expect(200)).body.data.rows[0].cells[2]).toBe(edit.value)
  await post('undo', 3).expect(200)
  await post('apply', 4, { type: 'removeColumns', columns: [2,3] }).expect(200)
  await post('redo', 5).expect(400)
  const reset = (await post('reset', 5).expect(200)).body.data
  expect(reset.history).toEqual([])
  expect(reset.rows).toEqual(initial.rows)
})

it('replays a validated mode fill from MongoDB and preserves legacy draft behavior', async () => {
  id = await upload('name,email\nAda,broken\nBen,broken\nCal,cal@example.org\nDee,')
  const operation = { type: 'fill', columns: [2], method: 'mode' }
  const filledEmail = response => response.body.data.rows[3].cells[1]

  expect(filledEmail(await post('apply', 0, operation).expect(200))).toBe('cal@example.org')
  expect(filledEmail(await preview().expect(200))).toBe('cal@example.org')
  expect(filledEmail(await post('undo', 1).expect(200))).toBe('')
  expect(filledEmail(await post('redo', 2).expect(200))).toBe('cal@example.org')

  const legacy = await Dataset.updateOne({ _id: id }, { $unset: { 'cleaning.steps.0.validateCandidates': 1 } })
  expect(legacy.modifiedCount).toBe(1)
  expect(filledEmail(await preview().expect(200))).toBe('broken')
})

it('saves a standalone scored version and keeps raw bytes and the original analysis', async () => {
  const doc = await Dataset.findById(id).select('+storageReference')
  const initial = (await request(app).post(base + '/' + id + '/analyze').set(csrf).set('Cookie', owner).expect(200)).body.data
  const steps = [{ type:'deduplicate' }, { type:'fill', columns:[4], method:'mean' }, edit,
    {type:'trim', columns:[2]}, {type:'rename', column:2, name:'Contact'}, {type:'edit', row:2, column:2, value:'A,"B"\nC'}]
  let draft
  for (const [i, op] of steps.entries()) draft = (await post('apply', i, op).expect(200)).body.data
  expect(draft.after.qualityScore).toBe(100)
  expect(draft.before.qualityScore).toBe(initial.qualityScore)
  expect(draft.rows[1].cells[3]).toBe('20')
  const saved = (await post('save', steps.length).expect(201)).body.data
  await post('save', steps.length).expect(400)
  expect(saved._id).not.toBe(id)
  const copy = await Dataset.findById(saved._id)
  expect(copy).toMatchObject({ status:'cleaned', rowCount:3, qualityScore:100 })
  expect(copy.columnNames[1]).toBe('Contact')
  const records = (await request(app).get(base + '/' + saved._id + '/preview').set('Cookie', owner)).body.data.rows
  expect(records.map(r => r.cells)).toEqual(draft.rows.map(r => r.cells))
  await request(app).get(base + '/' + saved._id + '/analysis').set('Cookie', other).expect(404)
  expect((await Dataset.findById(id)).analysisId.toString()).toBe(initial._id)
  expect(await readFile(join(directory, doc.storageReference), 'utf8')).toBe(csv)
  const recent = await request(app).get('/api/dashboard/recent-datasets?range=7d').set('Cookie', owner)
  expect(recent.body.data.items[0]).toMatchObject({ status:'cleaned', qualityScore:100 })
  expect((await preview()).body.data.savedId).toBe(saved._id)
  await request(app).delete(base + '/' + saved._id).set(csrf).set('Cookie', owner).expect(200)
  expect((await preview()).body.data.savedId).toBeUndefined()
  await post('save', steps.length).expect(201)
})

it('rolls back an interrupted save and releases its lock', async () => {
  await post('apply', 0, edit).expect(200)
  const files = await readdir(directory)
  const counts = async () => Promise.all([Issue.countDocuments(), Analysis.countDocuments()])
  const before = await counts()
  jest.spyOn(Dataset, 'create').mockRejectedValueOnce(Object.assign(new Error(), { name:'MongoNetworkError' }))
  try { await post('save', 1).expect(503) } finally { jest.restoreAllMocks() }
  expect(await counts()).toEqual(before)
  expect(await readdir(directory)).toEqual(files)
  await post('undo', 1).expect(200)
})
