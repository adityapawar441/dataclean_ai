import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  datasets: [mongoose.Schema.Types.ObjectId],
  runs: [mongoose.Schema.Types.ObjectId],
  name: { type: String, required: true, maxlength: 513 },
  filename: { type: String, required: true, maxlength: 255 },
  kind: { type: String, required: true, enum: ['analysis', 'comparison'] },
  qualityScore: { type: Number, min: 0, max: 100 },
  size: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  pdf: { type: Buffer, required: true, select: false },
}, { timestamps: true })
schema.index({ userId: 1, createdAt: -1, _id: -1 })
schema.index({ userId: 1, datasets: 1 })
export default mongoose.model('Report', schema)
