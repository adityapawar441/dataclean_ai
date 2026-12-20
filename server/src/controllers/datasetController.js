import { config } from '../config/env.js'
import Dataset from '../models/Dataset.js'
import { ApiError } from '../middleware/errorHandler.js'
import { importFile, previewFile } from '../services/datasetFiles.js'
import { editDataset } from '../services/analysis/runs.js'

const listing = 'originalName rowCount columnCount fileSize status uploadedAt createdAt qualityScore grade'

function cancellation(res) {
  const controller = new AbortController()
  res.once('close', () => { if (!res.writableFinished) controller.abort() })
  if (res.destroyed) controller.abort()
  return controller.signal
}

export async function upload(req, res) {
  const dataset = await importFile(req.file, req.user._id, cancellation(res))
  res.status(201).json({ success: true, data: { _id: dataset.id, originalName: dataset.originalName } })
}

export async function list(req, res) {
  const { page, status, search, sort, order } = req.filters
  const limit = 10
  const match = { userId: req.user._id }
  if (status) match.status = status
  if (search) match.originalName = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
  const direction = order === 'asc' ? 1 : -1
  const [items, total] = await Promise.all([
    Dataset.find(match).select(listing).sort({ [sort]: direction, _id: direction })
      .skip((page - 1) * limit).limit(limit).lean(),
    Dataset.countDocuments(match),
  ])
  res.json({ success: true, data: { items, total, page, limit, pages: Math.ceil(total / limit) } })
}

export async function owned(req, fields) {
  if (!/^[a-f0-9]{24}$/i.test(req.params.id)) throw new ApiError(400, 'Invalid dataset ID.')
  const dataset = await Dataset.findOne({ _id: req.params.id, userId: req.user._id }).select(fields).lean()
  if (!dataset) throw new ApiError(404, 'Dataset not found.')
  return dataset
}

export async function details(req, res) {
  const data = await owned(req, listing + ' columnNames columnTypes delimiter updatedAt analysisId breakdown calculationVersion columnQuality')
  res.json({ success: true, data })
}

export async function preview(req, res) {
  const signal = cancellation(res)
  const dataset = await owned(req, 'storageReference rowCount columnCount')
  const data = await previewFile(dataset, req.filters, signal)
  res.json({ success: true, data })
}

export async function destroy(req, res) {
  const dataset = await owned(req, 'storageReference userId')
  await editDataset(dataset, true)
  res.json({ success: true, message: 'Dataset deleted.' })
}

export function limits(req, res) {
  res.json({ success: true, data: config.csv })
}
