import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  datasets: [mongoose.Schema.Types.ObjectId],
  runs: [mongoose.Schema.Types.ObjectId],
  name: String, filename: String, kind: String, qualityScore: Number,
  size: Number, pdf: { type: Buffer, required: true, select: false },
}, { timestamps: true })
schema.index({ userId: 1, createdAt: -1, _id: -1 })
schema.index({ userId: 1, datasets: 1 })
export default mongoose.model('Report', schema)
