import mongoose from 'mongoose'
import { issueSchema, qualityFields } from './Dataset.js'

const id = { type: mongoose.Schema.Types.ObjectId, required: true }
const owner = { userId: id, datasetId: id }
const profile = new mongoose.Schema({
  name: String, type: String, uniqueCount: Number, missingCount: Number, missingPercent: Number,
  frequency: [new mongoose.Schema({ value: String, count: Number }, { _id: false })],
  min: Number, max: Number, mean: Number, median: Number, standardDeviation: Number,
}, { _id: false })

const analysis = new mongoose.Schema({
  ...owner, ...qualityFields, issueSummary: issueSchema, columnProfiles: [profile],
  affectedRows: Number, errorCount: Number, warnings: Number,
  status: { type: String, enum: ['processing', 'completed'], default: 'processing' },
}, { timestamps: true })
analysis.index({ userId: 1, datasetId: 1, status: 1, updatedAt: -1, _id: -1 })

const issue = new mongoose.Schema({
  ...owner, analysisId: id, row: Number, column: Number, originalRow: Number,
  value: String, issueType: String, severity: String, suggestedAction: String,
})
issue.index({ userId: 1, datasetId: 1, analysisId: 1, _id: 1 })
issue.index({ analysisId: 1, issueType: 1, _id: 1 })

export const Analysis = mongoose.model('Analysis', analysis)
export const Issue = mongoose.model('Issue', issue)
