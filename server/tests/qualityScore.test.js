import { calculateQualityScore as score, qualityTracker, grade } from '../src/services/qualityScoreService.js'

const base = { totalCells: 100, totalRows: 20, validatedNonMissingCells: 50, eligibleNonMissingCells: 90 }

it('scores perfect and dirty datasets using full precision', () => {
  expect(score(base)).toMatchObject({ qualityScore: 100, grade: 'Excellent' })
  expect(score({ ...base, missingCells: 10, exactDuplicateRows: 5, invalidCells: 10, inconsistentCells: 9 }))
    .toMatchObject({ qualityScore: 83.75, grade: 'Good' })
  expect([90, 75, 50, 49.99].map(grade)).toEqual(['Excellent', 'Good', 'Fair', 'Poor'])
})
it('handles empty, unavailable and out-of-range inputs', () => {
  expect(score({ totalRows: 0, totalCells: NaN })).toMatchObject({ qualityScore: null, grade: null })
  expect(score({ totalCells: 3, missingCells: 1, totalRows: 3 })).toMatchObject({
    qualityScore: 81.82, breakdown: { validity: null, consistency: null },
  })
  expect(score({ totalRows: 1, exactDuplicateRows: 12 }).qualityScore).toBe(0)
})
it('deduplicates penalties and ignores outliers and column-wide warnings', () => {
  const tracker = qualityTracker(10, [{ name: 'amount', type: 'Integer', missingCount: 0 }])
  for (let row = 2; row <= 10; row++) {
    for (const issueType of ['duplicate','duplicate','outlier','constant']) tracker.observe({ row, column: 1, issueType })
  }
  for (const issueType of ['number','mismatch','whitespace','capitalization']) tracker.observe({ row: 3, column: 1, issueType })
  expect(tracker.finish()).toMatchObject({ qualityScore: 73, grade: 'Fair', columnQuality: [{ qualityScore: 94 }] })
})
