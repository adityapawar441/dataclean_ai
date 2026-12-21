import { operation, transform } from '../src/services/cleaning/operations.js'

function apply(names, records, op, options) {
  const table = { names, rows: records.map(cells => ({ cells })), bytes: 0, sources: names.map((_, i) => i) }
  transform(table, operation.parse(op), 1024 ** 2, options)
  return table.rows.map(row => row.cells)
}

it.each([['mean', '4'], ['median', '2'], ['mode', '2'], ['custom', '0']])('fills only missing cells with %s', (method, result) => {
  const rows = ['0', '2', '2', '12', ' ', 'null', 'N/A'].map(v => [v])
  expect(apply(['amount'], rows, { type: 'fill', columns:[1], method, ...(method === 'custom' && {value:'0'}) }))
    .toEqual([['0'],['2'],['2'],['12'],[result],[result],[result]])
})

it('caps or removes outliers without touching blanks and invalid values', () => {
  for (const mode of ['cap','remove']) {
    const rows = ['1','2','3','4','100','bad',''].map(v => [v])
    const result = apply(['amount'], rows, { type:'outliers', columns:[1], mode })
    expect(result).toEqual([['1'],['2'],['3'],['4'],...(mode === 'cap' ? [['7']] : []),['bad'],['']])
  }
})

it('preserves exact integer means and avoids overflow for large finite values', () => {
  const fill = { type: 'fill', columns: [1], method: 'mean' }
  expect(apply(['amount'], [['1'], ['29'], ['']], fill).at(-1)).toEqual(['15'])
  expect(apply(['amount'], [['1e308'], ['1e308'], ['']], fill).at(-1)).toEqual(['1e+308'])
  expect(() => apply(['email'], [['0'], ['1'], ['']], fill)).toThrow('Incompatible')
})

it('normalizes flagged Boolean spelling and accepts a valid replacement for missing emails', () => {
  expect(apply(['active'], [['TRUE'], ['true'], ['False']], { type: 'case', columns: [1], mode: 'lower' }))
    .toEqual([['true'], ['true'], ['false']])
  expect(apply(['email'], [['0'], ['']], { type: 'fill', columns: [1], method: 'custom', value: 'a@b.co' }))
    .toEqual([['0'], ['a@b.co']])
})

it('standardizes explicit date orders without coercing invalid dates', () => {
  expect(apply(['date'], [['29/2/2024'], ['29/2/2023'], ['2025-01-02']], { type:'date', order:'DMY', columns:[1] }))
    .toEqual([['2024-02-29'],['29/2/2023'],['2025-01-02']])
  expect(apply(['event'], [['02/03/2024']], {type:'date', order:'MDY', columns:[1]})).toEqual([['2024-02-03']])
})

it('only converts compatible numbers and booleans', () => {
  expect(apply(['n'], [['+01.0'],['2.1'],['oops']], { type:'convert', target:'Integer', columns:[1] }))
    .toEqual([['1'],['2.1'],['oops']])
  expect(apply(['n'], [['.05'],['-0001.200']], { type:'convert', target:'Decimal', columns:[1] }))
    .toEqual([['0.05'],['-1.200']])
  expect(apply(['flag'], [['YES'],['0'],['no'],['unknown']], { type:'convert', target:'Boolean', columns:[1] }))
    .toEqual([['true'],['false'],['false'],['unknown']])
})

it('supports multi-column text cleaning, literal replacements and selected row removal', () => {
  let rows = [['  aDa  lovelace ', ' uk '], ['jo','UK'],['Ada','uk']]
  rows = apply(['name','country'], rows, {type:'trim', columns:[1,2]})
  rows = apply(['name','country'], rows, {type:'case', mode:'title', columns:[1]})
  rows = apply(['name','country'], rows, {type:'replace', from:'uk', value:'GB', columns:[2]})
  expect(rows).toEqual([['Ada Lovelace','GB'],['Jo','UK'],['Ada','GB']])
  expect(apply(['name','country'], rows, {type:'removeRows', rows:[3,2]})).toEqual([['Ada Lovelace','GB']])
})

it('rejects unusable fill values and unsupported operations', () => {
  expect(() => apply(['amount'], [['']], {type:'fill', method:'mean', columns:[1]})).toThrow()
  expect(() => apply(['amount'], [['']], {type:'fill', method:'custom', value:'text', columns:[1]})).toThrow()
  expect(() => apply(['name'], [['Alex']], {type:'removeColumns', columns:[1]})).toThrow()
  expect(() => apply(['age'], [['12']], {type:'case', mode:'upper', columns:[1]})).toThrow()
  expect(() => apply(['age'], [['12']], {type:'fill', method:'mode', columns:[0]})).toThrow()
})

it('does not use invalid values when filling or profiling typed columns', () => {
  const fill = { type: 'fill', columns: [1], method: 'mode' }
  expect(apply(['email'], [['bad'], ['bad'], ['a@b.co'], ['']], fill).at(-1)).toEqual(['a@b.co'])
  expect(() => apply(['email'], [['bad'], ['']], fill)).toThrow('No valid populated values')
  expect(apply(['email'], [['bad'], ['']], fill, { validateCandidates: false }).at(-1)).toEqual(['bad'])
  const rows = ['1', '2', '3', '4', '100', '9e8', ''].map(value => [value])
  // The column is explicitly numeric and accepts exponent notation when inferred as decimal.
  expect(apply(['amount'], rows, { ...fill, method: 'median' }).at(-1)).toEqual(['3.5'])
})
