import { periods, summary, trend, issues, recent } from '../services/dashboard.js'

export async function getSummary(req, res) {
  const { current, previous } = periods(req.filters.range)
  const [data, comparison] = await Promise.all([
    summary(req.user._id, current),
    previous ? summary(req.user._id, previous) : null,
  ])
  res.json({ success: true, data: { ...data, previous: comparison } })
}

function readDashboard(load) {
  return async (req, res) => {
    const { current } = periods(req.filters.range)
    const data = await load(req.user._id, current, req.filters)
    res.json({ success: true, data })
  }
}

export const getTrend = readDashboard(trend)
export const getIssues = readDashboard(issues)
export const getRecent = readDashboard(recent)
