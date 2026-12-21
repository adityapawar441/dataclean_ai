import { pipeline } from 'node:stream/promises'
import { open, readFile } from 'node:fs/promises'
import { z } from 'zod'
import Dataset from '../models/Dataset.js'
import { Analysis, Issue } from '../models/Analysis.js'
import Report from '../models/Report.js'
import { ApiError } from '../middleware/errorHandler.js'
import { privatePath } from '../services/datasetFiles.js'
import { safeCsv, analysisJson, filename } from '../services/exports.js'
import { version, familyOf, compare, analysisFor } from '../services/versions.js'
import { editDataset, purge } from '../services/analysis/runs.js'
import { owned as datasetFields } from './datasetController.js'
import { saveCopy } from '../services/cleaning/workspace.js'
import { generatePdf } from '../services/reports/pdf.js'

const id = z.string().regex(/^[a-f0-9]{24}$/i)
const page = z.string().regex(/^[1-9]\d{0,6}$/).transform(Number).default(1)
const filters = z.strictObject({
  search: z.string().trim().max(255).default(''), page,
  sort: z.enum(['date','name','score']).default('date'), order: z.enum(['asc','desc']).default('desc'),
})
const parse = (schema, input) => {
  const result = schema.safeParse(input)
  if (!result.success) throw new ApiError(400, 'Invalid parameters.')
  return result.data
}
const ok = (res, data) => res.json({ success:true, data })
const owned = req => version(req.user._id, req.params.id)
const escape = s => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&')

export function listing(reports) {
  const Model = reports ? Report : Dataset
  const name = reports ? 'name' : 'originalName'
  const schema = filters.extend({
    kind: z.enum(reports ? ['analysis','comparison'] : ['original','cleaned','restored']).optional(),
  })
  return async (req, res) => {
    const { search, page, sort, order, kind } = parse(schema, req.query)
    const match = { userId:req.user._id }
    if (search) match[name] = { $regex: escape(search), $options:'i' }
    if (reports && kind) match.kind = kind
    else if (kind === 'restored') match.restoredFrom = { $exists:true }
    else if (kind) {
      match.sourceId = { $exists:kind === 'cleaned' }
      match.restoredFrom = { $exists:false }
    }
    const field = { name, date:'createdAt', score:'qualityScore' }[sort]
    const limit = 10, direction = order === 'asc' ? 1 : -1
    const [items, total] = await Promise.all([
      Model.find(match).select(reports ? '-userId -__v' :
        'originalName rowCount columnCount sourceId sourceRevision restoredFrom qualityScore grade createdAt status analysisId')
        .sort({ [field]:direction, _id:direction }).skip((page-1)*limit).limit(limit).lean(),
      Model.countDocuments(match),
    ])
    ok(res,{ items, total, limit, page, pages:Math.ceil(total/limit) })
  }
}

export async function history(req,res) {
  const item = await owned(req)
  const { page: current } = parse(z.strictObject({page}), req.query)
  const family = String(await familyOf(item))
  const all = await Dataset.find({userId:req.user._id, $or:[
    { familyId:family }, { _id:family }, { sourceId:{ $exists:true }, familyId:{ $exists:false } },
  ]}).select('sourceId familyId originalName createdAt').sort({createdAt:-1}).lean()
  const byId = new Map(all.map(v => [String(v._id),v]))
  const versions = all.filter(v => {
    while (!v.familyId && v.sourceId && byId.has(String(v.sourceId))) v = byId.get(String(v.sourceId))
    return String(v.familyId || v.sourceId || v._id) === family
  })
  const match = {userId:req.user._id, datasetId:item._id, status:'completed', _id:{ $ne:item.processingId } }
  const [total, runs] = await Promise.all([
    Analysis.countDocuments(match),
    Analysis.find(match).select('updatedAt qualityScore grade errorCount warnings issueSummary breakdown')
      .sort({updatedAt:-1,_id:-1}).skip((current-1)*10).limit(10).lean(),
  ])
  ok(res,{ name:item.originalName, versions, operations:item.operations || [], current:item.analysisId,
    runs:{ items:runs, total, pages:Math.ceil(total/10), limit:10, page:current } })
}

export async function restore(req,res) {
  parse(z.strictObject({}),req.body ?? {})
  const item = await owned(req)
  const { columnNames, columnTypes, rowCount, columnCount, delimiter } = item
  const csv = await readFile(privatePath(item.storageReference))
  const copy = await saveCopy(item, null, { csv, metadata:{ columnNames, columnTypes, rowCount, columnCount, delimiter } },
    { _id:item._id, userId:item.userId, processingId:null })
  res.status(201)
  ok(res,copy)
}

export async function deleteRun(req,res) {
  const item = await owned(req)
  const run = parse(id,req.params.run)
  if (item.processingId || String(item.analysisId) === run.toLowerCase()) throw new ApiError(409,'Cannot remove an active analysis.')
  await analysisFor(item,run)
  await purge({ datasetId:item._id, userId:item.userId },run)
  ok(res,{ deleted:true })
}

export async function comparison(req,res) {
  const { after, page: current } = parse(z.strictObject({ after:id, page }), req.query)
  const a = await owned(req), b = await version(req.user._id,after)
  ok(res,await compare(a,b,current))
}

export async function csv(req,res) {
  const item = await datasetFields(req, 'originalName storageReference delimiter')
  // Open first so a missing file gets a JSON error before pipeline owns the response.
  const file = await open(privatePath(item.storageReference), 'r')
  res.attachment(filename(item,'-safe.csv')).type('text/csv; charset=utf-8')
  await pipeline(file.createReadStream({ encoding: 'utf8' }), source => safeCsv(source, item.delimiter), res)
}

export async function json(req,res) {
  const item = await owned(req)
  const { run } = parse(z.strictObject({run:id.optional()}),req.query)
  if (!run && !item.analysisId) throw new ApiError(409,'Analyze the dataset first.')
  const report = await analysisFor(item,run)
  res.attachment(filename(item,'-analysis-'+String(report._id).slice(-6)+'.json')).type('application/json')
  await pipeline(analysisJson(item,report),res)
}

export async function createReport(req,res) {
  const { datasetId, beforeId, runId } = parse(z.strictObject({datasetId:id,beforeId:id.optional(),runId:id.optional()}),req.body)
  const userId = req.user._id
  const item = await version(userId,datasetId)
  const before = beforeId && await version(userId,beforeId)
  if (before && (String(before._id) === String(item._id) || String(await familyOf(before)) !== String(await familyOf(item)))) {
    throw new ApiError(400, 'Choose two versions of the same dataset.')
  }
  const targetId = runId || item.analysisId || (await editDataset(item))._id
  const run = await analysisFor(item,targetId)
  const comparison = before && await compare(before,item,1,run)
  const diagnostics = await Issue.aggregate([
    { $match: { userId, datasetId:item._id, analysisId:run._id,
      issueType:{ $in:['email','number','date','url','mismatch','outlier'] } } },
    { $group: { _id:{ column:'$column', type:'$issueType' }, count:{ $sum:1 }, first:{ $min:'$row' } } },
    { $sort: { count:-1, '_id.column':1, '_id.type':1 } },
  ])
  const date = new Date(), kind = before ? 'comparison' : 'analysis'
  const pdf = generatePdf(item,run,date,comparison,diagnostics)
  const datasets = before ? [before._id,item._id] : [item._id]
  const report = await Report.create({ userId, kind, datasets, runs:[before?.analysisId,run._id].filter(Boolean),
    name:before ? before.originalName+' → '+item.originalName : item.originalName, qualityScore:run.qualityScore,
    filename:filename(item,'-'+kind+'-'+date.toISOString().slice(0,10)+'.pdf'), size:pdf.length, pdf })
  if (await Dataset.countDocuments({userId,_id:{$in:datasets}}) !== datasets.length) {
    await Report.deleteOne({userId,_id:report._id})
    throw new ApiError(409,'Dataset was deleted.')
  }
  res.status(201)
  ok(res,{ _id:report._id, filename:report.filename })
}

export async function pdf(req,res) {
  const report = await Report.findOne({userId:req.user._id,_id:parse(id,req.params.id)}).select('+pdf')
  if (!report) throw new ApiError(404,'Report not found.')
  res.attachment(report.filename).type('application/pdf')
  if (req.query.view === '1') res.set('Content-Disposition',res.get('Content-Disposition').replace(/^attachment/,'inline'))
  res.send(report.pdf)
}

export async function deleteReport(req,res) {
  const result = await Report.deleteOne({ userId:req.user._id,_id:parse(id,req.params.id) })
  if (!result.deletedCount) throw new ApiError(404,'Report not found.')
  ok(res,{ deleted:true })
}
