import { z } from 'zod'
import { Analysis, Issue } from '../models/Analysis.js'
import { ApiError } from '../middleware/errorHandler.js'
import { owned } from './datasetController.js'
import { editDataset } from '../services/analysis/runs.js'
import { rules } from '../services/analysis/rules.js'

export const columnsQuery = z.strictObject({
  page: z.string().regex(/^[1-9]\d{0,7}$/).transform(Number).default(1),
  limit: z.enum(['10', '25', '50']).transform(Number).default(10),
  search: z.string().trim().max(255).default(''),
})
const groups = ['invalidFormats', 'inconsistencies']
export const issuesQuery = columnsQuery.extend({
  issueType: z.enum([...Object.keys(rules), ...groups]).optional(),
  severity: z.enum(['error', 'warning']).optional(),
  column: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).optional(),
})
export const noQuery = z.strictObject({})

export async function runAnalysis(req, res) {
  if (req.body != null && !noQuery.safeParse(req.body).success) throw new ApiError(400, 'Analysis requires no parameters.')
  const dataset = await owned(req, 'userId')
  res.json({ success: true, data: await editDataset(dataset) })
}

async function current(req, profiles = false) {
  const dataset = await owned(req, 'userId analysisId status columnNames')
  const filter = { datasetId: dataset._id, userId: dataset.userId, _id: dataset.analysisId }
  const report = dataset.analysisId && await Analysis.findOne(filter)
    .select(profiles ? 'columnProfiles columnQuality' : '-columnProfiles -userId -__v').lean()
  return { dataset, report }
}

export async function summary(req, res) {
  const { dataset, report } = await current(req)
  const status = dataset.status === 'processing' ? 'processing' : report?.status ?? dataset.status
  res.json({ success: true, data: { ...report, status } })
}

function pageData({ page, limit }, items, total) {
  return { success: true, data: { items, total, page, limit, pages: Math.ceil(total / limit) } }
}

export async function columns(req, res) {
  const { report } = await current(req, true)
  if (!report) throw new ApiError(404, 'Analyze the dataset first.')
  const { page, limit, search } = req.filters
  const items = report.columnProfiles.map((profile, i) => ({ ...profile, ...report.columnQuality?.[i], column: i + 1 }))
    .filter(p => [p.name, p.type].some(text => text.toLowerCase().includes(search.toLowerCase())))
  res.json(pageData(req.filters, items.slice((page - 1) * limit, page * limit), items.length))
}

export async function issues(req, res) {
  const { dataset, report } = await current(req)
  if (!report) throw new ApiError(404, 'Analyze the dataset first.')
  const { page, limit, search, ...filters } = req.filters
  const match = { ...filters, userId: dataset.userId, datasetId: dataset._id, analysisId: report._id }
  if (groups.includes(filters.issueType)) {
    match.issueType = { $in: Object.keys(rules).filter(type => rules[type][0] === filters.issueType) }
  }
  if (search) {
    const literal = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
    const names = dataset.columnNames.flatMap((name, i) => name.toLowerCase().includes(search.toLowerCase()) ? [i + 1] : [])
    match.$or = [{ value: literal }, { issueType: literal }, { column: { $in: names } }]
    if (/^\d{1,8}$/.test(search)) match.$or.push({ row: Number(search) }, { originalRow: Number(search) })
  }
  const [items, total] = await Promise.all([
    Issue.find(match).select('-userId -datasetId -analysisId -__v').sort({ _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    Issue.countDocuments(match),
  ])
  res.json(pageData(req.filters, items, total))
}
