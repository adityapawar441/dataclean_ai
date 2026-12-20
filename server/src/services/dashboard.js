import Dataset, { issueKeys } from '../models/Dataset.js'

const day = 86400000
const pageSize = 5

// UTC calendar days, with a half-open boundary between adjacent periods.
export function periods(range, now = new Date()) {
  if (range === 'all') return { current: { $lte: now } }
  const length = Number.parseInt(range, 10) * day
  const start = new Date(Math.floor(now.getTime() / day) * day + day - length)
  return {
    current: { $gte: start, $lte: now },
    previous: { $gte: new Date(start.getTime() - length), $lt: start },
  }
}

function completed(userId, period) {
  return {
    userId,
    // Keep the published summary visible until its replacement is complete.
    $or: [
      { status: { $in: ['analyzed', 'cleaned'] } },
      { status: 'processing', analysisId: { $type: 'objectId' } },
    ],
    analyzedAt: { $type: 'date', ...period },
  }
}

const issueSums = Object.fromEntries(issueKeys.map(key => [key, { $sum: '$issueSummary.' + key }]))
const totalIssues = row => issueKeys.reduce((sum, key) => sum + (row?.[key] ?? 0), 0)

export async function summary(userId, period) {
  const [[uploads], [scores]] = await Promise.all([
    Dataset.aggregate([
      { $match: { userId, createdAt: period } },
      { $group: { _id: null, datasets: { $sum: 1 }, records: { $sum: '$rowCount' } } },
    ]),
    Dataset.aggregate([
      { $match: completed(userId, period) },
      { $group: {
        _id: null,
        analyzed: { $sum: 1 },
        scored: { $sum: { $cond: [{ $isNumber: '$qualityScore' }, 1, 0] } },
        summaries: { $sum: { $cond: ['$issueSummary', 1, 0] } },
        average: { $avg: '$qualityScore' },
        excellent: { $sum: { $cond: [{ $gte: ['$qualityScore', 90] }, 1, 0] } },
        atLeastGood: { $sum: { $cond: [{ $gte: ['$qualityScore', 75] }, 1, 0] } },
        atLeastFair: { $sum: { $cond: [{ $gte: ['$qualityScore', 50] }, 1, 0] } },
        ...issueSums,
      } },
    ]),
  ])

  const { excellent = 0, atLeastGood = 0, atLeastFair = 0, analyzed = 0 } = scores ?? {}
  return {
    totalDatasets: uploads?.datasets ?? 0,
    totalRecords: uploads?.records ?? 0,
    averageQualityScore: scores?.average ?? null,
    totalIssues: totalIssues(scores),
    summaries: scores?.summaries ?? 0,
    analyzed,
    breakdown: { excellent, good: atLeastGood - excellent, fair: atLeastFair - atLeastGood, poor: (scores?.scored ?? 0) - atLeastFair },
  }
}

export function trend(userId, period) {
  return Dataset.aggregate([
    { $match: { ...completed(userId, period), qualityScore: { $type: 'number' } } },
    { $group: {
      _id: { $dateToString: { format: '%Y-%m-%d', date: '$analyzedAt' } },
      score: { $avg: '$qualityScore' },
      count: { $sum: 1 },
    } },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, date: '$_id', score: 1, count: 1 } },
  ])
}

export async function issues(userId, period) {
  const [counts] = await Dataset.aggregate([
    { $match: { ...completed(userId, period), issueSummary: { $ne: null } } },
    { $group: { _id: null, ...issueSums, summaries: { $sum: 1 } } },
  ])
  return {
    counts: Object.fromEntries(issueKeys.filter((key, i) => i < 4 || counts?.[key]).map(key => [key, counts?.[key] ?? 0])),
    total: totalIssues(counts),
    summaries: counts?.summaries ?? 0,
  }
}

export async function recent(userId, period, { page, search, sort, order }) {
  const match = { userId, createdAt: period }
  if (search) {
    // Match literal filenames, including dots, brackets and other regex characters.
    match.originalName = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
  }
  const direction = order === 'asc' ? 1 : -1
  const [total, items] = await Promise.all([
    Dataset.countDocuments(match),
    Dataset.find(match)
      .select('originalName fileSize rowCount columnCount status qualityScore analyzedAt createdAt')
      .sort({ [sort]: direction, _id: direction })
      .skip((page - 1) * pageSize).limit(pageSize).lean(),
  ])
  return { items, page, pageSize, total, pages: Math.ceil(total / pageSize) }
}
