import { readFile, writeFile, rm } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { Types } from 'mongoose'
import Papa from 'papaparse'
import { readCsv } from '../../../../shared/csv.mjs'
import Dataset from '../../models/Dataset.js'
import { config } from '../../config/env.js'
import { ApiError } from '../../middleware/errorHandler.js'
import { privatePath } from '../datasetFiles.js'
import { analyze } from '../analysis/engine.js'
import { formatFor } from '../analysis/rules.js'
import { buildAnalysis, purge } from '../analysis/runs.js'
import { infer, transform } from './operations.js'
import { familyOf } from '../versions.js'

const limitBytes = () => config.csv.maxFileSizeMB * 1024 ** 2
const conflict = () => new ApiError(409, 'The dataset changed or is busy. Reload the draft and retry.')

function serialize(table) {
  // Quote headers to avoid delimiter ambiguity. Preserve empty single-cell records.
  const lines = [Papa.unparse([table.names], { quotes: true })]
  let bytes = Buffer.byteLength(lines[0])
  for (const { cells } of table.rows) {
    const line = Papa.unparse([cells]) || '""'
    bytes += 1 + Buffer.byteLength(line)
    if (bytes > limitBytes()) throw new ApiError(413, 'Working copy exceeds the upload size limit.')
    lines.push(line)
  }
  return Buffer.from(lines.join('\n'))
}

async function materialize(source, state) {
  const buffer = await readFile(privatePath(source.storageReference))
  const rows = []
  const meta = await readCsv([buffer], config.csv, (original, index) => {
    rows.push({ index, original, cells: original.slice() })
  })
  if (meta.rowCount !== source.rowCount || JSON.stringify(meta.columnNames) !== JSON.stringify(source.columnNames)) {
    throw new ApiError(409, 'The original file no longer matches this dataset.')
  }
  const table = { names: meta.columnNames.slice(), sources: meta.columnNames.map((_, i) => i), rows, bytes: buffer.length }
  for (const step of state.steps.slice(0, state.cursor)) {
    // Existing drafts must replay with the rules that accepted their operations.
    step.changed = transform(table, step.operation, limitBytes(), { validateCandidates: step.validateCandidates === true })
  }
  const csv = state.cursor ? serialize(table) : buffer
  const metadata = state.cursor ? await readCsv([csv], config.csv) : meta
  if (metadata.rowCount !== table.rows.length || JSON.stringify(metadata.columnNames) !== JSON.stringify(table.names)) {
    throw new ApiError(409, 'Could not preserve the working copy. No changes applied.')
  }
  return { table, csv, metadata: { ...metadata, columnTypes: infer(table) }, buffer }
}

const summary = stats => ({
  qualityScore: stats.scores.qualityScore, grade: stats.scores.grade,
  breakdown: stats.scores.breakdown,
  issueSummary: stats.issueSummary, findings: stats.warnings + stats.errorCount,
})

async function preview(source, state, copy, filters) {
  const { csv, metadata, table, buffer } = copy
  const total = table.rows.length, limit = filters.limit
  const pages = Math.ceil(total / limit), page = Math.min(filters.page, pages)
  const start = (page - 1) * limit
  const rows = table.rows.slice(start, start + limit).map(({ index, original, cells }, i) => ({
    index: start + i + 1, sourceRow: index, cells, issues: {},
    originals: Object.fromEntries(table.sources.flatMap((sourceIndex, j) =>
      original[sourceIndex] === cells[j] ? [] : [[j + 1, original[sourceIndex]]])),
  }))
  const first = {}
  const stats = await analyze(metadata, () => [csv], batch => {
    for (const { row, column, issueType } of batch) {
      first[issueType] ??= { row, column }
      const record = rows[row - start - 1]
      if (!record) continue
      const tags = record.issues[column || 0] ??= []
      tags.push(issueType)
    }
  })
  const after = summary(stats)
  if (!state.before) state.before = state.cursor ? summary(await analyze(source, () => [buffer], () => {})) : after
  const columns = stats.columnProfiles.map(({ name, type, min, uniqueCount }, i) => ({
    name, type, format: formatFor(name, type), original: source.columnNames[table.sources[i]],
    hasNumbers: min !== null, hasValues: uniqueCount > 0,
  }))
  return {
    name: source.originalName, revision: state.revision, cursor: state.cursor, savedId: state.savedId,
    history: state.steps.map(({ operation, changed }) => ({ type: operation.type, changed,
      method: operation.mode || operation.method || operation.order || operation.target })),
    before: { ...state.before, rows: source.rowCount, columns: source.columnCount },
    after: { ...after, rows: total, columns: columns.length }, first, columns, rows, total, page, limit, pages,
  }
}

export async function saveCopy(source, state, copy, match) {
  const restoring = !state
  if (!restoring && (!state.cursor || state.savedId)) throw new ApiError(400, 'Apply a new change before saving.')
  const { csv, metadata, table } = copy
  const familyId = await familyOf(source)
  const lineage = restoring ? {
    restoredFrom: source._id, rowIds: source.rowIds, columnIds: source.columnIds,
    operations: source.operations, baseline: source.baseline,
  } : {
    sourceId: source._id, sourceRevision: state.revision,
    rowIds: table.rows.map(r => source.rowIds?.[r.index - 1] ?? r.index),
    columnIds: table.sources.map(i => source.columnIds?.[i] ?? i + 1),
    operations: state.steps.slice(0, state.cursor).map(({ operation: op, changed, at, qualityScore }) => ({
      type: op.type, method: op.method || op.mode || op.target || op.order, changed, at, qualityScore,
      columns: op.columns || (op.column ? [op.column] : []), row: op.row,
    })),
    baseline: { ...state.before, rows: source.rowCount, columns: source.columnCount, name: source.originalName },
  }
  const _id = new Types.ObjectId(), processingId = new Types.ObjectId()
  const { userId } = source
  const claimed = await Dataset.updateOne(match, { $set: { processingId } })
  if (!claimed.matchedCount) throw conflict()
  const lock = { _id: source._id, userId, processingId }
  const suffix = restoring ? '-restored-' + _id.toString().slice(-6) + '.csv' : '-cleaned-v' + state.revision + '.csv'
  const originalName = source.originalName.slice(0, -4).slice(0, 255 - suffix.length) + suffix
  const storageReference = randomUUID()
  const path = privatePath(storageReference)
  const dataset = { ...metadata, _id, userId, originalName, storageReference, fileSize: csv.length,
    familyId, rowOrigin: source.rowOrigin || source._id, ...lineage, status: restoring && source.status !== 'cleaned' ? 'analyzed' : 'cleaned' }
  let written = false
  try {
    await writeFile(path, csv, { flag: 'wx', mode: 0o600 })
    written = true
    const { fields } = await buildAnalysis(dataset, processingId)
    await Dataset.create({ ...dataset, ...fields })
    return { _id, originalName, qualityScore: fields.qualityScore }
  } catch (error) {
    if (written && !await Dataset.exists({ _id, userId })) {
      await rm(path, { force: true })
      await purge({ userId, datasetId: _id }, processingId)
    }
    if (error.code === 11000) throw conflict()
    throw error
  } finally {
    await Dataset.updateOne(lock, { $unset: { processingId: 1 } })
  }
}

export async function workspace(source, action, input, filters) {
  const state = source.cleaning ?? { revision: 0, cursor: 0, steps: [] }
  // A deleted copy leaves the revision available to save again.
  if (state.cursor && ['preview', 'save'].includes(action)) {
    const saved = await Dataset.exists({ userId: source.userId, sourceId: source._id, sourceRevision: state.revision })
    state.savedId = saved?._id
  }
  const match = { _id: source._id, userId: source.userId, processingId: null,
    'cleaning.revision': source.cleaning ? state.revision : null }
  if (action !== 'preview' && (source.processingId || input.revision !== state.revision)) throw conflict()
  if (action === 'save') {
    return saveCopy(source, state, await materialize(source, state), match)
  }
  if (action === 'apply') {
    state.steps = state.steps.slice(0, state.cursor)
    state.steps.push({ operation: input.operation, at: new Date(), validateCandidates: true })
    state.cursor++
    if (Buffer.byteLength(JSON.stringify(state.steps)) > 4 * 1024 ** 2) {
      throw new ApiError(413, 'History is full. Save a version to continue cleaning on that copy.')
    }
  }
  if (action === 'undo') state.cursor--
  if (action === 'redo') state.cursor++
  if (state.cursor < 0 || state.cursor > state.steps.length) throw new ApiError(400, 'No operation available.')
  if (action === 'reset') {
    state.cursor = 0
    state.steps = []
  }
  if (action !== 'preview') {
    state.revision++
  }
  const data = await preview(source, state, await materialize(source, state), filters)
  if (action !== 'preview') {
    if (action === 'apply') state.steps.at(-1).qualityScore = data.after.qualityScore
    const result = await Dataset.updateOne(match, { $set: { cleaning: state } })
    if (!result.matchedCount) throw conflict()
  }
  return data
}
