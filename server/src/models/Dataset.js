import mongoose from 'mongoose'

const count = { type: Number, min: 0, required: true, validate: Number.isSafeInteger }
export const issueKeys = ['missingValues', 'duplicateRows', 'invalidFormats', 'typeMismatches', 'inconsistencies', 'outliers', 'constantColumns']
export const issueSchema = new mongoose.Schema(
  Object.fromEntries(issueKeys.map(key => [key, { ...count, default: 0 }])),
  { _id: false },
)

const score = { type: Number, min: 0, max: 100, default: null }
export const qualityFields = {
  qualityScore: score, grade: String, calculationVersion: Number,
  breakdown: mongoose.Schema.Types.Mixed,
  columnQuality: { type: [new mongoose.Schema({ qualityScore: score, grade: String, missingCount: Number }, { _id: false })], default: undefined },
}

const datasetSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  originalName: { type: String, required: true, trim: true, maxlength: 255 },
  fileSize: { ...count },
  rowCount: { ...count },
  columnCount: { ...count },
  columnNames: { type: [String], default: undefined },
  columnTypes: {
    type: [new mongoose.Schema({
      type: { type: String, required: true },
      confidence: { type: Number, min: 0, max: 100 },
      samples: [String],
    }, { _id: false })],
    default: undefined,
  },
  delimiter: { type: String, enum: [',', ';', '\t'] },
  previewRows: { type: [[String]], default: undefined, select: false },
  storageReference: { type: String, select: false, immutable: true },
  uploadedAt: { type: Date, default: Date.now },
  status: {
    type: String,
    enum: ['uploaded', 'processing', 'analyzed', 'cleaned', 'failed'],
    default: 'uploaded',
    required: true,
  },
  ...qualityFields,
  issueSummary: { type: issueSchema, default: null },
  analyzedAt: { type: Date, default: null },
  analysisId: { type: mongoose.Schema.Types.ObjectId, ref: 'Analysis' },
  processingId: mongoose.Schema.Types.ObjectId,
  cleaning: { type: mongoose.Schema.Types.Mixed, select: false },
  sourceId: mongoose.Schema.Types.ObjectId,
  sourceRevision: Number,
  familyId: mongoose.Schema.Types.ObjectId,
  rowOrigin: mongoose.Schema.Types.ObjectId,
  restoredFrom: mongoose.Schema.Types.ObjectId,
  rowIds: { type: [Number], default: undefined, select: false },
  columnIds: { type: [Number], default: undefined, select: false },
  operations: { type: [mongoose.Schema.Types.Mixed], default: undefined, select: false },
  baseline: { type: mongoose.Schema.Types.Mixed, select: false },
}, { timestamps: true })

datasetSchema.index({ userId: 1, createdAt: -1, _id: -1 })
datasetSchema.index({ userId: 1, analyzedAt: -1 })
datasetSchema.index({ userId: 1, uploadedAt: -1, _id: -1 })
datasetSchema.index({ userId: 1, familyId: 1, createdAt: -1 })
datasetSchema.index({ userId: 1, calculationVersion: 1, analysisId: 1 })
datasetSchema.index({ userId: 1, sourceId: 1, sourceRevision: 1 },
  { unique: true, partialFilterExpression: { sourceId: { $exists: true } } })

export default mongoose.model('Dataset', datasetSchema)
