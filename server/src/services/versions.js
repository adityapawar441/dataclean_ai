import { createReadStream } from 'node:fs'
import { readCsv } from '../../../shared/csv.mjs'
import Dataset from '../models/Dataset.js'
import { Analysis } from '../models/Analysis.js'
import { ApiError } from '../middleware/errorHandler.js'
import { privatePath } from './datasetFiles.js'
import { analyze } from './analysis/engine.js'

export async function familyOf(dataset) {
  let current = dataset
  while (!current.familyId && current.sourceId) {
    const parent = await Dataset.findOne({ userId: dataset.userId, _id: current.sourceId }).select('sourceId familyId').lean()
    if (!parent) return current.sourceId
    current = parent
  }
  return current.familyId || current._id
}

export async function version(userId, id) {
  if (!/^[a-f0-9]{24}$/i.test(id)) throw new ApiError(400, 'Invalid version.')
  const item = await Dataset.findOne({ userId, _id: id })
    .select('+storageReference +rowIds +columnIds +baseline +operations').lean()
  if (!item) throw new ApiError(404, 'Dataset not found.')
  return item
}

const stream = item => createReadStream(privatePath(item.storageReference))

export async function analysisFor(item, id = item.analysisId) {
  if (id) {
    if (String(item.processingId) === String(id).toLowerCase()) throw new ApiError(409, 'Analysis is still publishing.')
    const run = await Analysis.findOne({ userId: item.userId, datasetId: item._id, _id: id, status: 'completed' })
      .select('-userId -__v').lean()
    if (!run) throw new ApiError(404, 'Analysis not found.')
    return run
  }
  const { scores, ...stats } = await analyze(item, () => stream(item), () => {})
  return { ...scores, ...stats }
}

export function stats(item, run) {
  const { qualityScore, grade, issueSummary, breakdown } = run
  return { id: item._id, name: item.originalName, rows: item.rowCount, columns: item.columnCount, bytes: item.fileSize,
    qualityScore, grade, issueSummary, breakdown, findings: run.errorCount + run.warnings }
}

const delta = (before, after) => before == null || after == null ? null : Number((after - before).toFixed(2))

export function changes(before, after) {
  return {
    improvement: delta(before.qualityScore, after.qualityScore),
    missingResolved: before.issueSummary.missingValues - after.issueSummary.missingValues,
    duplicateReduction: before.issueSummary.duplicateRows - after.issueSummary.duplicateRows,
    validity: delta(before.breakdown?.validity?.score, after.breakdown?.validity?.score),
    consistency: delta(before.breakdown?.consistency?.score, after.breakdown?.consistency?.score),
  }
}

async function readRecords(item, visit) {
  const result = await readCsv(stream(item), { maxRows: item.rowCount, maxColumns: item.columnCount }, visit)
  if (result.rowCount !== item.rowCount || JSON.stringify(result.columnNames) !== JSON.stringify(item.columnNames)) {
    throw new ApiError(409, 'File does not match this version.')
  }
}

async function differences(a, b, page) {
  if (String(a.rowOrigin || a._id) !== String(b.rowOrigin || b._id)) return null
  const common = a.columnNames.flatMap((_, i) => {
    const id = a.columnIds?.[i] ?? i + 1
    const j = b.columnIds ? b.columnIds.indexOf(id) : id - 1
    return j >= 0 && j < b.columnCount ? [[i, j]] : []
  })
  const left = new Map(), rows = [], limit = 20
  const counts = { added: 0, removed: 0, modified: 0 }
  let total = 0
  function record(type, id, before, after) {
    counts[type]++
    if (Math.floor(total++ / limit) === page - 1) rows.push({ type, id, before, after })
  }
  await readRecords(a, (cells, index) => {
    left.set(a.rowIds?.[index - 1] ?? index, { cells, index })
  })
  await readRecords(b, (cells, index) => {
    const id = b.rowIds?.[index - 1] ?? index
    const prior = left.get(id)
    if (!prior) record('added', id, null, index)
    else if (common.some(([i,j]) => prior.cells[i] !== cells[j])) record('modified', id, prior.index, index)
    left.delete(id)
  })
  for (const [id, prior] of left) record('removed', id, prior.index, null)
  return { ...counts, rows, page, limit, total, pages: Math.ceil(total / limit) }
}

export async function compare(a, b, page = 1, targetRun) {
  if (String(a._id) === String(b._id) || String(a.userId) !== String(b.userId) ||
    String(await familyOf(a)) !== String(await familyOf(b))) throw new ApiError(400, 'Choose two versions of the same dataset.')
  const before = stats(a, await analysisFor(a))
  const after = stats(b, targetRun || await analysisFor(b))
  return { before, after, changes: changes(before, after), records: await differences(a, b, page) }
}
