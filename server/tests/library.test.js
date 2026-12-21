import { jest } from '@jest/globals'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'
import request from 'supertest'
import app from '../src/app.js'
import Dataset from '../src/models/Dataset.js'
import { Analysis, Issue } from '../src/models/Analysis.js'
import Report from '../src/models/Report.js'
import { config } from '../src/config/env.js'
import { connectDatabase, disconnectDatabase } from '../src/config/database.js'
import { startTestDatabase } from './testDatabase.js'
import { changes } from '../src/services/versions.js'

jest.setTimeout(30000)
let mongo, dir, owner, other
const base = '/api/datasets'
const csrf = { 'X-Requested-With': 'XMLHttpRequest' }
const get = (path, auth=owner) => request(app).get(base+path).set('Cookie', auth)
const post = (path, body={}, auth=owner) => request(app).post(base+path).set(csrf).set('Cookie',auth).send(body)
const del = (path, auth=owner) => request(app).delete(base+path).set(csrf).set('Cookie',auth)
async function upload(data, name='Customers.csv') {
  const result = await request(app).post(base+'/upload').set(csrf).set('Cookie',owner)
    .attach('file',Buffer.from(data),name).expect(201)
  return result.body.data._id
}
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(),'library-'))
  config.storageDir = dir
  mongo = await startTestDatabase()
  await connectDatabase(mongo.getUri())
  async function register(email) {
    const result = await request(app).post('/api/auth/register').set(csrf)
      .send({ name:'Library User',email,password:'LibraryTest123!' }).expect(201)
    return result.headers['set-cookie'][0].split(';')[0]
  }
  owner = await register('owner@example.com')
  other = await register('other@example.com')
},120000)
afterAll(async () => {
  await disconnectDatabase()
  await mongo?.stop()
  if (dir) await rm(dir,{recursive:true, force:true})
})

it.each([
  ['clean', {}, 100],
  ['dirty', {missingValues:2,duplicateRows:1,invalidFormats:2,outliers:1,inconsistencies:2}],
  ['duplicate', {duplicateRows:2}],
  ['missing', {missingValues:3}],
  ['invalid', {invalidFormats:4}],
  ['outlier', {outliers:1}, 100],
])('analyzes and exports the %s fixture',async (name,expected,score = null) => {
  const bytes = await readFile(new URL('./fixtures/'+name+'.csv',import.meta.url))
  const path = '/'+await upload(bytes,name+'.csv')
  const report = (await post(path+'/analyze').expect(200)).body.data
  expect(report.issueSummary).toMatchObject(expected)
  if (score != null) expect(report.qualityScore).toBe(score)
  const json = (await get(path+'/analysis.json').expect(200)).body
  expect(json.issues).toHaveLength(report.warnings+report.errorCount)
  expect(json.dataset.qualityScore).toBe(report.qualityScore)
  await del(path).expect(200)
})

it('excludes missing markers from numeric inference and guards sensitive downloads', async () => {
  const path = '/'+await upload('Value\n2\n4\nNULL\nn/a')
  expect((await get(path)).body.data.columnTypes[0]).toMatchObject({type:'Integer',confidence:100})
  const csv = await get(path+'/export.csv').expect(200)
  expect(csv.headers['cache-control']).toBe('no-store')
  expect(csv.headers['x-content-type-options']).toBe('nosniff')
  await request(app).post(base+path+'/restore').set('Cookie',owner).expect(403)
  await post(path+'/cleaning/apply',{revision:0,operation:{type:'fill',columns:[1],method:'mean'}}).expect(200)
  const copy = (await post(path+'/cleaning/save',{revision:1}).expect(201)).body.data._id
  expect((await get('/'+copy+'/preview')).body.data.rows.map(r=>r.cells[0])).toEqual(['2','4','3','3'])
  await del('/'+copy).expect(200)
  await del(path).expect(200)
})

it('streams safe fields without changing quotes, delimiters, BOM or stored bytes',async () => {
  const csv = '\ufeff=heading;note;city\r\n"  @test";"a;""b""\nline";東京\r\n-42;+123;001'
  const id = await upload(csv)
  const response = await get('/'+id+'/export.csv').expect(200)
  expect(response.headers['content-disposition']).toContain('Customers-safe.csv')
  expect(response.text).toBe('\ufeff"\'=heading";note;city\r\n"\'  @test";"a;""b""\nline";東京\r\n"\'-42";"\'+123";001')
  const doc = await Dataset.findById(id).select('+storageReference')
  expect(await readFile(join(dir,doc.storageReference),'utf8')).toBe(csv)
  await del('/'+id).expect(200)
})

it('keeps the original readable when the upload acknowledgement is lost', async () => {
  const create = Dataset.create.bind(Dataset)
  const spy = jest.spyOn(Dataset, 'create').mockImplementationOnce(async data => {
    await create(data)
    throw Object.assign(new Error(), { name: 'MongoNetworkError' })
  })
  try {
    const path = '/' + await upload('city\nParis')
    expect((await get(path + '/export.csv').expect(200)).text).toBe('city\nParis')
    await del(path).expect(200)
  } finally {
    spy.mockRestore()
  }
})

it('finishes deleting files, findings and reports when the delete acknowledgement is lost', async () => {
  const id = await upload('email\nbad')
  await post('/reports', { datasetId: id }).expect(201)
  const remove = Dataset.deleteOne.bind(Dataset)
  const spy = jest.spyOn(Dataset, 'deleteOne').mockImplementationOnce(async filter => {
    await remove(filter)
    throw Object.assign(new Error(), { name: 'MongoNetworkError' })
  })
  try {
    await del('/' + id).expect(200)
  } finally {
    spy.mockRestore()
  }
  expect(await Analysis.countDocuments({ datasetId: id })).toBe(0)
  expect(await Issue.countDocuments({ datasetId: id })).toBe(0)
  expect(await Report.countDocuments({ datasets: id })).toBe(0)
  expect(await readdir(dir)).toEqual([])
})

it('returns a JSON error for a missing original and lets the owner delete its metadata', async () => {
  const id = await upload('city\nParis')
  const item = await Dataset.findById(id).select('+storageReference')
  await rm(join(dir, item.storageReference))
  const response = await get('/' + id + '/export.csv').expect(404)
  expect(response.body.message).toBe('Original CSV not found.')
  expect(response.headers['content-disposition']).toBeUndefined()
  await del('/' + id, other).expect(404)
  await del('/' + id).expect(200)
  await get('/' + id).expect(404)
})

it('neutralizes a quoted formula spanning the 64 KiB stream boundary', async () => {
  const prefix = 'a,b\n' + '123,456\n'.repeat(8191)
  const id = await upload(prefix + '1," =SUM(1,2)"\n2,"a""b"')
  const response = await get('/'+id+'/export.csv').expect(200)
  expect(response.text).toBe(prefix + '1,"\' =SUM(1,2)"\n2,"a""b"')
  await del('/'+id).expect(200)
})

it('preserves completed runs and streams owner-only historical JSON',async () => {
  const id = await upload('x,email\n1,broken\n2,a@b.co')
  const path = '/'+id
  const first = (await post(path+'/analyze').expect(200)).body.data
  const current = (await post(path+'/analyze').expect(200)).body.data
  const log = (await get(path+'/history').expect(200)).body.data
  expect(log.runs.total).toBe(2)
  const result = await get(path+'/analysis.json?run='+first._id).expect(200)
  expect(result.body.analysis._id).toBe(first._id)
  expect(result.body.issues).toMatchObject([{issueType:'email',row:1}])
  expect(result.text).not.toMatch(/storageReference|userId/)
  await del(path+'/history/'+current._id).expect(409)
  await del(path+'/history/'+first._id,other).expect(404)
  await del(path+'/history/'+first._id).expect(200)
  await get(path+'/analysis.json?run='+first._id).expect(404)
  await del(path).expect(200)
})

it('compares stable records across removal, rename, edit and restore and cleans up reports',async () => {
  const id = await upload('id,name\n1,Lee\n1,Lee\n2,\n3,Amir')
  const path = '/'+id
  const ops = [{type:'deduplicate'},{type:'edit',row:2,column:2,value:'Lin'},{type:'rename',column:2,name:'Contact'}]
  for (const [revision,operation] of ops.entries()) await post(path+'/cleaning/apply',{revision,operation}).expect(200)
  const copy = (await post(path+'/cleaning/save',{revision:3}).expect(201)).body.data._id
  await post(path+'/cleaning/reset',{revision:3}).expect(200)
  expect((await get('/'+copy+'/history')).body.data.operations).toHaveLength(3)
  const data = (await get(path+'/compare?after='+copy).expect(200)).body.data
  expect(data.changes).toMatchObject({missingResolved:1, duplicateReduction:1, validity:null})
  expect(data.changes.improvement).toBeGreaterThan(0)
  expect(data.records).toMatchObject({added:0,removed:1,modified:1})
  expect(data.records.rows.find(r=>r.type==='modified')).toMatchObject({id:3,before:3,after:2})
  const restored = (await post(path+'/restore').expect(201)).body.data._id
  expect(restored).not.toBe(id)
  expect((await get('/'+copy+'/compare?after='+restored)).body.data.records.added).toBe(1)
  expect((await get(path+'/compare?after='+restored)).body.data.records.total).toBe(0)
  const unrelated = await upload('a\n1')
  await get(path+'/compare?after='+unrelated).expect(400)
  await post('/reports',{datasetId:copy,beforeId:unrelated}).expect(400)
  await post('/reports',{datasetId:copy,beforeId:id},other).expect(404)
  const result = (await post('/reports',{datasetId:copy,beforeId:id}).expect(201)).body.data
  const pdf = '/reports/'+result._id
  await get(pdf,other).expect(404)
  await del(pdf,other).expect(404)
  const download = await get(pdf).expect(200)
  expect(download.body.subarray(0,5).toString()).toBe('%PDF-')
  expect(download.body.toString('latin1').match(/\/Type \/Page\b/g).length).toBeGreaterThan(1)
  expect((await get(pdf+'?view=1')).headers['content-disposition']).toContain('inline')
  expect((await get('/reports?kind=comparison&search=customers')).body.data.total).toBe(1)
  expect((await get('/history?kind=cleaned&sort=name&order=asc')).body.data.total).toBe(1)
  expect((await get('/history?page=2')).body.data.items).toEqual([])
  for (const route of ['/history','/reports',path+'/history',path+'/export.csv',path+'/analysis.json']) {
    await request(app).get(base+route).expect(401)
  }
  for (const route of ['/history','/reports']) expect((await get(route,other)).body.data.total).toBe(0)
  for (const route of ['/history','/export.csv','/analysis.json','/compare?after='+copy]) await get(path+route,other).expect(404)
  await post(path+'/restore',{},other).expect(404)
  await del(path).expect(200)
  expect(await Report.countDocuments()).toBe(0)
  await get('/'+restored+'/export.csv').expect(200)
  await get('/'+copy+'/compare?after='+restored).expect(200)
  const saved = (await post('/reports',{datasetId:restored}).expect(201)).body.data
  await del('/reports/'+saved._id).expect(200)
  for (const key of [restored,copy,unrelated]) await del('/'+key).expect(200)
  expect(await readdir(dir)).toEqual([])
})

it('rejects version metadata supplied during restoration and foreign run IDs', async () => {
  const first = await upload('id\n1')
  const second = await upload('id\n2')
  const run = (await post('/'+first+'/analyze').expect(200)).body.data._id
  await post('/'+second+'/restore',{sourceId:first}).expect(400)
  await post('/reports',{datasetId:second,runId:run}).expect(404)
  await get('/'+second+'/analysis.json?run='+run).expect(404)
  await del('/'+first).expect(200)
  await del('/'+second).expect(200)
})

it('prints an increase in duplicates in the downloaded comparison PDF', async () => {
  const source = await upload('Name\nAda\nAda\nBen\nCal')
  const path = '/' + source
  for (const [revision, row] of [3, 4].entries()) {
    await post(path + '/cleaning/apply', {
      revision, operation: { type: 'edit', row, column: 1, value: 'Ada' },
    }).expect(200)
  }
  const copy = (await post(path + '/cleaning/save', { revision: 2 }).expect(201)).body.data._id
  const comparison = (await get(path + '/compare?after=' + copy).expect(200)).body.data
  expect(comparison.changes.duplicateReduction).toBe(-2)

  const report = (await post('/reports', { beforeId: source, datasetId: copy }).expect(201)).body.data
  const pdf = (await get('/reports/' + report._id).expect(200)).body
  // jsPDF writes Flate-compressed page streams with explicit byte lengths.
  const text = Array.from(pdf.toString('latin1').matchAll(/\/Length (\d+)\s*\/Filter \/FlateDecode\s*>>\s*stream\r?\n/g),
    match => {
      const start = match.index + match[0].length
      return inflateSync(pdf.subarray(start, start + Number(match[1]))).toString('latin1')
    }).join('\n')
  const cells = Array.from(text.matchAll(/\(([^()\r\n]*)\) Tj/g), match => match[1])
  expect(cells.join(' | ')).toContain('Duplicates | 1 | 3 | 2 more')
  expect(text).toContain('3 exact duplicate rows after the first match.')
  await del('/' + copy).expect(200)
  await del(path).expect(200)
})

it('measures changes in points and preserves negative reductions', () => {
  const before = {qualityScore:60.21,issueSummary:{missingValues:3,duplicateRows:0},breakdown:{validity:{score:50},consistency:{score:90}}}
  const after = {qualityScore:78.32,issueSummary:{missingValues:1,duplicateRows:1},breakdown:{validity:{score:80},consistency:{score:83}}}
  expect(changes(before,after)).toEqual({improvement:18.11,missingResolved:2,duplicateReduction:-1,validity:30,consistency:-7})
})
