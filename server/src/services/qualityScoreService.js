import { formatFor } from './analysis/rules.js'

export const calculationVersion = 1
const weights = { completeness: 30, uniqueness: 25, validity: 25, consistency: 20 }
const round = value => Math.round((value + Number.EPSILON * 100) * 100) / 100

export function grade(score) {
  if (!Number.isFinite(score)) return null
  return score >= 90 ? 'Excellent' : score >= 75 ? 'Good' : score >= 50 ? 'Fair' : 'Poor'
}

export function calculateQualityScore({
  totalCells, missingCells, totalRows, exactDuplicateRows,
  validatedNonMissingCells, invalidCells, eligibleNonMissingCells, inconsistentCells,
} = {}) {
  const inputs = {
    completeness: [missingCells, totalCells], uniqueness: [exactDuplicateRows, totalRows],
    validity: [invalidCells, validatedNonMissingCells], consistency: [inconsistentCells, eligibleNonMissingCells],
  }
  const breakdown = {}
  let weighted = 0, available = 0
  for (const [key, [count = 0, total]] of Object.entries(inputs)) {
    if (!Number.isSafeInteger(total) || total <= 0 || !Number.isSafeInteger(count)) {
      breakdown[key] = null
      continue
    }
    const affected = Math.min(total, Math.max(count, 0))
    const ratio = 1 - affected / total
    const weight = weights[key]
    weighted += weight * ratio
    available += weight
    breakdown[key] = { affected, total, weight, score: round(ratio * 100) }
  }
  const qualityScore = available ? Math.min(100, Math.max(0, round(100 * weighted / available))) : null
  return { qualityScore, grade: grade(qualityScore), breakdown, calculationVersion }
}

// One byte per cell tracks independent penalties across batches, regardless of order.
export function qualityTracker(totalRows, profiles) {
  const duplicates = new Uint8Array(totalRows)
  let exactDuplicateRows = 0
  const columns = profiles.map(({ name, type, missingCount }) => {
    const populated = totalRows - missingCount
    const validated = formatFor(name, type) || ['Integer', 'Decimal', 'Boolean'].includes(type)
    return {
      seen: new Uint8Array(totalRows),
      counts: { totalCells: totalRows, missingCells: missingCount, eligibleNonMissingCells: populated,
        validatedNonMissingCells: validated ? populated : 0, invalidCells: 0, inconsistentCells: 0 },
    }
  })
  function observe({ row, column, issueType }) {
    if (!(row >= 1 && row <= totalRows)) return
    const i = row - 1
    if (issueType === 'duplicate') {
      if (!duplicates[i]) exactDuplicateRows++
      duplicates[i] = 1
      return
    }
    const bit = ['whitespace', 'capitalization'].includes(issueType) ? 1 :
      ['email', 'date', 'url', 'number', 'mismatch'].includes(issueType) ? 2 : 0
    if (!bit) return
    const { seen, counts } = columns[column - 1]
    if (seen[i] & bit) return
    seen[i] |= bit
    counts[bit === 1 ? 'inconsistentCells' : 'invalidCells']++
  }
  function finish() {
    const totals = { totalRows, exactDuplicateRows }
    const columnQuality = columns.map(({ counts }) => {
      for (const [key, count] of Object.entries(counts)) totals[key] = (totals[key] || 0) + count
      const { qualityScore, grade } = calculateQualityScore(counts)
      return { qualityScore, grade, missingCount: counts.missingCells }
    })
    return { ...calculateQualityScore(totals), columnQuality }
  }
  return { observe, finish }
}
