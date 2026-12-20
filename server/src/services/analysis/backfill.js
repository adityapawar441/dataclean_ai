import Dataset from '../../models/Dataset.js'
import { Analysis, Issue } from '../../models/Analysis.js'
import { qualityTracker, calculationVersion } from '../qualityScoreService.js'

const pending = new Map()

async function upgrade(userId) {
  const filter = { userId, analysisId: { $type: 'objectId' }, calculationVersion: { $ne: calculationVersion } }
  for await (const dataset of Dataset.find(filter).select('analysisId rowCount columnCount').lean().cursor()) {
    const { _id: datasetId, analysisId, rowCount, columnCount } = dataset
    const run = { datasetId, userId, _id: analysisId, status: 'completed' }
    const report = await Analysis.findOne(run).select('columnProfiles').lean()
    if (!report || report.columnProfiles?.length !== columnCount) continue
    const tracker = qualityTracker(rowCount, report.columnProfiles)
    const issues = Issue.find({ userId, datasetId, analysisId }).select('row column issueType').lean()
    for await (const issue of issues.cursor()) tracker.observe(issue)
    const scores = tracker.finish()
    const updated = await Analysis.updateOne(run, { $set: scores }, { timestamps: false })
    if (updated.matchedCount) {
      await Dataset.updateOne({ userId, _id: datasetId, analysisId }, { $set: scores }, { timestamps: false })
    }
  }
}

// Share one owner-scoped migration across concurrent dashboard requests.
export async function ensureScores(req, res, next) {
  if (req.method === 'GET' || (req.method === 'POST' && req.path === '/reports')) {
    const key = req.user.id
    if (!pending.has(key)) pending.set(key, upgrade(req.user._id).finally(() => pending.delete(key)))
    await pending.get(key)
  }
  next()
}
