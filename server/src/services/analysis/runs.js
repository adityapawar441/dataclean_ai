import { createReadStream } from 'node:fs'
import { Types } from 'mongoose'
import Dataset from '../../models/Dataset.js'
import Report from '../../models/Report.js'
import { Analysis, Issue } from '../../models/Analysis.js'
import { ApiError } from '../../middleware/errorHandler.js'
import { privatePath, removeDataset } from '../datasetFiles.js'
import { analyze } from './engine.js'

export async function purge(owner, run) {
  await Issue.deleteMany(run ? { ...owner, analysisId: run } : owner)
  await Analysis.deleteMany(run ? { ...owner, _id: run } : owner)
}

export async function buildAnalysis(dataset, processingId) {
  const owner = { userId: dataset.userId, datasetId: dataset._id }
  const path = privatePath(dataset.storageReference)
  await Analysis.create({ ...owner, _id: processingId })
  const { scores, ...stats } = await analyze(dataset, () => createReadStream(path), rows =>
    Issue.insertMany(rows.map(row => ({ ...owner, analysisId: processingId, ...row }))))
  const result = await Analysis.findByIdAndUpdate(processingId, { ...stats, ...scores, status: 'completed' },
    { returnDocument: 'after' }).select('-columnProfiles -userId -__v').lean()
  if (!result) throw new ApiError(409, 'Analysis results unavailable. Please retry.')
  return { result, fields: { ...scores, analyzedAt: new Date(), issueSummary: stats.issueSummary, analysisId: processingId } }
}

// A conditional write serializes analysis and deletion even across API processes.
export async function editDataset(dataset, deleting = false) {
  const { _id, userId } = dataset
  const owner = { userId, datasetId: _id }
  const processingId = new Types.ObjectId()
  const lock = { _id, userId, processingId }
  const previous = await Dataset.findOneAndUpdate(
    { _id, userId, processingId: null },
    { $set: { processingId, status: 'processing' } },
    { returnDocument: 'before' },
  ).select('+storageReference').lean()
  if (!previous) throw new ApiError(409, 'Dataset is busy or has been removed. Try again shortly.')

  let result
  try {
    if (deleting) {
      await removeDataset(previous)
      await purge(owner)
      await Report.deleteMany({ userId, datasets: _id })
      return
    }
    if (previous.columnTypes?.length !== previous.columnCount || previous.columnNames?.length !== previous.columnCount) {
      throw new ApiError(409, 'CSV metadata unavailable.')
    }
    const run = await buildAnalysis(previous, processingId)
    result = run.result
    const published = await Dataset.updateOne(lock, {
      $set: { status: previous.sourceId || previous.status === 'cleaned' ? 'cleaned' : 'analyzed', ...run.fields },
      $unset: { processingId: 1 },
    })
    if (!published.matchedCount) throw new ApiError(409, 'Dataset changed during analysis.')
  } catch (error) {
    // A lost acknowledgement can make a successful publish look like a failed write.
    // Only discard this run if we still owned the lock and rolled it back.
    const restored = await Dataset.updateOne(lock, { $set: { status: previous.status }, $unset: { processingId: 1 } })
    if (restored.matchedCount && !deleting) await purge(owner, processingId)
    throw error
  }
  // Keep completed runs and their findings until the owner deletes them.
  return result
}
