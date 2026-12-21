import { readCsv, validateCsvFilename } from '../../shared/csv.mjs'

const limits = { maxRows: 2, maxColumns: 2 }

function parse(text, onRow) {
  return readCsv(Array.from(Buffer.from(text), byte => Uint8Array.of(byte)), limits, onRow)
}

it('preserves UTF-8, multiline cells, escaped quotes and delimiters across chunks', async () => {
  const csv = '\uFEFF"Name";"Notes"\r\nJos\u00E9;"a;\r\nb ""quoted"""\r\nAda;'
  expect(await parse(csv)).toMatchObject({
    delimiter: ';',
    columnNames: ['Name', 'Notes'],
    rowCount: 2,
    previewRows: [['José', 'a;\r\nb "quoted"'], ['Ada', '']],
  })
})

it.each([
  ['Name, name\nx,y', /duplicate column/i],
  ['Name,Value\nx', /expected 2/i],
  ['Name\n"open', /unclosed/i],
  ['Name\nx"y"', /quotation marks/i],
  ['Name\nx\ny\nz', /limit the csv to 2 data rows/i],
])('rejects malformed or oversized records', async (text, message) => {
  await expect(parse(text)).rejects.toThrow(message)
})

it('stops scanning when an asynchronous row consumer requests it', async () => {
  const visited = []
  await parse('Name\nAda\n"bad', async cells => {
    visited.push(cells)
    return false
  })
  expect(visited).toEqual([['Ada']])
})

it('uses the same filename rules for browser validation and upload', () => {
  expect(() => validateCsvFilename('Orders.CSV')).not.toThrow()
  expect(() => validateCsvFilename('a'.repeat(251) + '.csv')).not.toThrow()
  expect(() => validateCsvFilename('.csv')).toThrow(/extension/)
})

it.each([
  ['slash', 'folder/file.csv'],
  ['backslash', 'folder\\file.csv'],
  ['colon', 'bad:name.csv'],
  ['newline', 'line\nbreak.csv'],
  ['256 characters', 'a'.repeat(252) + '.csv'],
])('rejects a CSV filename containing %s', (_, name) => {
  expect(() => validateCsvFilename(name)).toThrow('Invalid CSV filename.')
})
