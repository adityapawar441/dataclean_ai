import { readCsv } from '../../../../shared/csv.mjs'
import { ApiError } from '../../middleware/errorHandler.js'
import { profiler } from './profile.js'
import { qualityTracker } from '../qualityScoreService.js'
import { invalid, missing, rules } from './rules.js'

export async function analyze(dataset, open, write) {
  const columns = dataset.columnNames.map((name, i) => profiler(name, dataset.columnTypes[i].type))
  const limits = { maxRows: dataset.rowCount, maxColumns: dataset.columnCount }
  async function scan(visit) {
    const { columnNames, rowCount } = await readCsv(open(), limits, visit)
    if (rowCount !== dataset.rowCount || columnNames.length !== dataset.columnCount ||
      columnNames.some((name, i) => name !== dataset.columnNames[i])) {
      throw new ApiError(409, 'The original CSV no longer matches this dataset. Upload a new copy.')
    }
  }
  await scan(cells => {
    cells.forEach((value, i) => columns[i].observe(value))
  })
  const columnProfiles = columns.map(column => column.finish(dataset.rowCount))
  const tracker = qualityTracker(dataset.rowCount, columnProfiles)
  const issueSummary = Object.fromEntries(Object.values(rules).map(([key]) => [key, 0]))
  const seen = new Map()
  let batch = [], affectedRows = 0, warnings = 0, errors = 0, size = 0

  function flag(issueType, row, column, value, originalRow = null) {
    const [key, severity, suggestedAction] = rules[issueType]
    issueSummary[key]++
    if (severity === 'warning') warnings++
    else errors++
    size += value.length
    batch.push({ issueType, row, column, value, originalRow, severity, suggestedAction })
  }

  for (const [i, profile] of columnProfiles.entries()) {
    if (profile.uniqueCount === 1) flag('constant', null, i + 1, profile.frequency[0].value)
  }
  function flush() {
    const pending = batch
    batch = []
    size = 0
    pending.forEach(tracker.observe)
    return write(pending)
  }
  await scan((cells, row) => {
    const before = batch.length
    const key = JSON.stringify(cells)
    if (seen.has(key)) flag('duplicate', row, null, key, seen.get(key))
    else seen.set(key, row)

    cells.forEach((raw, i) => {
      const column = columns[i], text = raw.trim()
      if (missing(raw)) return flag('missing', row, i + 1, raw)
      const problem = invalid(text, column)
      if (problem) flag(problem, row, i + 1, raw)
      else if (column.outlier(text)) flag('outlier', row, i + 1, raw)
      if (text !== raw || /[ \t]{2,}/.test(text)) flag('whitespace', row, i + 1, raw)
      if (column.inconsistent(text)) flag('capitalization', row, i + 1, raw)
    })
    if (batch.length > before) affectedRows++
    if (batch.length >= 500 || size >= 500000) return flush()
  })
  if (batch.length) await flush()
  return { issueSummary, columnProfiles, affectedRows, warnings, errorCount: errors, scores: tracker.finish() }
}
