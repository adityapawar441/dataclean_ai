import { createReadStream } from 'node:fs'
import { rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { Types } from 'mongoose'
import { readCsv } from '../../../shared/csv.mjs'
import { config } from '../config/env.js'
import Dataset from '../models/Dataset.js'
import { ApiError } from '../middleware/errorHandler.js'
import { columnSampler } from './inferColumns.js'

export function privatePath(reference) {
  if (!/^[a-f0-9-]{36}$/.test(reference)) throw new ApiError(409, 'Original CSV is unavailable.')
  return join(config.storageDir, reference)
}

export async function importFile(file, userId, signal) {
  const sampler = columnSampler()
  let key
  try {
    const metadata = await readCsv(createReadStream(file.path), config.csv, sampler.observe, signal)
    signal.throwIfAborted()
    key = { _id: new Types.ObjectId(), userId }
    const saved = await Dataset.create({
      ...metadata, ...key, originalName: file.originalname, fileSize: file.size,
      storageReference: file.filename, columnTypes: sampler.results(), status: 'uploaded',
    })
    signal.throwIfAborted()
    return saved
  } catch (error) {
    // A failed acknowledgement can still mean the insert committed. Keep the file if unsure.
    if (key) {
      const saved = await Dataset.findOne(key)
      if (saved && !signal.aborted) return saved
      if (saved) await deleteMetadata(key)
    }
    await rm(file.path, { force: true })
    throw error
  }
}

export async function previewFile(dataset, { page, limit, search }, signal) {
  const start = (page - 1) * limit
  const needle = search.toLowerCase()
  let matched = 0
  const rows = []
  const stream = createReadStream(privatePath(dataset.storageReference))
  // Scan for matches without retaining all rows. Unfiltered totals are already indexed in metadata.
  await readCsv(stream, { maxRows: dataset.rowCount, maxColumns: dataset.columnCount }, (cells, index) => {
    if (needle && !cells.some(cell => cell.toLowerCase().includes(needle))) return
    if (matched++ >= start && rows.length < limit) rows.push({ index, cells })
    if (!needle && rows.length === limit) return false
  }, signal)
  const total = needle ? matched : dataset.rowCount
  return { rows, page, limit, total, pages: Math.ceil(total / limit) }
}

async function deleteMetadata(key) {
  try {
    const result = await Dataset.deleteOne(key)
    if (!result.deletedCount) throw new ApiError(409, 'Could not confirm dataset deletion.')
  } catch (error) {
    // Continue cleaning up a committed delete even when its acknowledgement was lost.
    if (await Dataset.exists(key)) throw error
  }
}

export async function removeDataset(dataset) {
  const path = privatePath(dataset.storageReference)
  const pending = path + '.removing'
  // Reserve the file before removing metadata. Restore it on a database failure.
  let moved = false
  try {
    await rename(path, pending)
    moved = true
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  try {
    await deleteMetadata({ _id: dataset._id, userId: dataset.userId })
  } catch (error) {
    if (moved) await rename(pending, path)
    throw error
  }
  await rm(pending, { force: true, maxRetries: 3 })
}
