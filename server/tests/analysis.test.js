import { analyze } from '../src/services/analysis/engine.js'
import { profiler } from '../src/services/analysis/profile.js'
import { invalid, missing } from '../src/services/analysis/rules.js'
import { columnSampler } from '../src/services/inferColumns.js'

it('profiles only valid values for the inferred numeric type', () => {
  const column = profiler('quantity', 'Integer')
  for (const value of ['1', '2', '3', '4', '500.5', 'N/A']) column.observe(value)
  expect(column.finish(6)).toMatchObject({ max: 4, mean: 2.5, median: 2.5, missingCount: 1 })
  expect(column.outlier('500.5')).toBe(false)
})

async function run(names, types, rows) {
  const issues = []
  const csv = [names, ...rows].map(row => row.join(',')).join('\n')
  const report = await analyze({
    columnNames: names, columnTypes: types.map(type => ({ type })),
    rowCount: rows.length, columnCount: names.length,
  }, () => [Buffer.from(csv)], batch => issues.push(...batch))
  return { issues, ...report }
}

it('keeps zeros and false, skips sentinel values and counts each affected record once', async () => {
  expect(['', ' ', ' NULL ', 'n/a', '0', 'false'].map(missing)).toEqual([true, true, true, true, false, false])
  const result = await run(['count', 'active'], ['Integer', 'Boolean'], [['0', 'false'], ['NULL', ' '], ['', 'N/A']])
  expect(result).toMatchObject({ affectedRows: 2, errorCount: 4, warnings: 2 })
  expect(result.columnProfiles[0]).toMatchObject({ min: 0, max: 0, uniqueCount: 1, missingCount: 2 })
  expect(result.columnProfiles[0].missingPercent).toBeCloseTo(66.66667)
})

it('distinguishes invalid formats from inferred type conflicts', async () => {
  const result = await run(['email', 'date', 'URL', 'amount', 'x', 'active'],
    ['Mixed', 'Date', 'String', 'Decimal', 'Integer', 'Boolean'],
    [['a@b.co', '2024-02-29', 'https://example.org', '2.5', '3', 'true'],
     ['a@@b', '2023-02-29', 'bad', '2.2.2', '1.5', 'maybe']])
  expect(result.issueSummary).toMatchObject({ invalidFormats: 4, typeMismatches: 2 })
  expect(result.errorCount).toBe(6)
  expect(invalid('javascript:alert(1)', { format: 'url' })).toBe('url')
})

it('uses the header format when the sample suggests an incompatible type', async () => {
  const result = await run(['email', 'date', 'URL', 'amount'], ['Integer', 'Integer', 'Boolean', 'Boolean'],
    [['0', '20240229', 'yes', 'no'], ['a@b.co', '2024-02-29', 'https://example.org', '2.5']])
  expect(result.issues.map(issue => [issue.row, issue.issueType])).toEqual([
    [1, 'email'], [1, 'date'], [1, 'url'], [1, 'number'],
  ])
  expect(result.columnProfiles[0].mean).toBeNull()
  expect(result.columnProfiles[3].mean).toBe(2.5)
  expect(invalid('1.5', { type: 'Integer', format: 'number' })).toBe('mismatch')
})

it('profiles finite scientific notation while preserving identifier strings', async () => {
  const names = ['mass', 'id']
  const rows = ['1e3', '2E+3', '3.0e3', '4e3', 'bad'].map(value => [value, value])
  const sampler = columnSampler()
  rows.forEach((row, i) => sampler.observe(row, i + 1, names))
  const types = sampler.results().map(column => column.type)
  expect(types).toEqual(['Decimal', 'String'])
  const result = await run(names, types, rows)
  expect(result.columnProfiles[0].mean).toBe(2500)
  expect(result.issues).toMatchObject([{ row: 5, column: 1, issueType: 'mismatch' }])
})

it('uses exact original duplicates, case frequency, whitespace warnings and one constant finding', async () => {
  const result = await run(['city', 'country'], ['String', 'String'],
    [['Delhi', 'IN'], [' delhi ', 'IN'], ['Delhi', 'IN'], ['Delhi', 'IN']])
  expect(result.issueSummary).toMatchObject({ duplicateRows: 2, inconsistencies: 2, constantColumns: 1 })
  expect(result.issues.filter(i => i.issueType === 'duplicate').map(i => [i.row, i.originalRow])).toEqual([[3, 1], [4, 1]])
  expect(result.columnProfiles[0].frequency[0]).toEqual({ value: 'Delhi', count: 3 })
  expect(result.warnings).toBe(3)
})

it('uses interpolated quartiles, strict fences and population standard deviation', async () => {
  const result = await run(['n'], ['Integer'], [[1], [2], [3], [4], [100]])
  expect(result.issues).toMatchObject([{ issueType: 'outlier', row: 5, severity: 'warning' }])
  expect(result.columnProfiles[0]).toMatchObject({ min: 1, max: 100, median: 3 })
  expect(result.columnProfiles[0].mean).toBeCloseTo(22)
  expect(result.columnProfiles[0].standardDeviation).toBeCloseTo(Math.sqrt(1522))
  const even = await run(['n'], ['Integer'], [[1], [2], [3], [4]])
  expect(even.columnProfiles[0].median).toBe(2.5)
  expect(even.issues).toEqual([])
})

it('scans beyond the inference sample, handles all-missing columns and awaits batch writes', async () => {
  const result = await run(['id', 'blank'], ['String', 'Empty'], Array.from({ length: 1001 }, (_, i) => [i, '']))
  expect(result.issues).toHaveLength(1001)
  expect(result.issues.at(-1).row).toBe(1001)
  expect(result.columnProfiles[1]).toMatchObject({ uniqueCount: 0, median: null, missingPercent: 100 })
})

it('rejects a changed header or a truncated second pass instead of mixing two datasets', async () => {
  const dataset = { columnNames: ['city'], columnTypes: [{ type: 'String' }], rowCount: 2, columnCount: 1 }
  for (const second of ['country\nIN\nUK', 'city\nPune']) {
    const inputs = ['city\nPune\nDelhi', second]
    await expect(analyze(dataset, () => [Buffer.from(inputs.shift())], () => {})).rejects.toMatchObject({ status: 409 })
  }
})

it('preserves field boundaries and compares quoted multiline records exactly', async () => {
  const dataset = { columnNames: ['name', 'note'], columnTypes: [{ type: 'String' }, { type: 'String' }], rowCount: 3, columnCount: 2 }
  const source = 'name,note\n"A,B","two\nlines"\nA,"B,two\nlines"\n"A,B","two\nlines"'
  const issues = []
  const report = await analyze(dataset, () => [Buffer.from(source)], batch => issues.push(...batch))
  expect(report.affectedRows).toBe(1)
  expect(issues).toMatchObject([{ issueType: 'duplicate', row: 3, originalRow: 1 }])
  expect(JSON.parse(issues[0].value)).toEqual(['A,B', 'two\nlines'])
})
