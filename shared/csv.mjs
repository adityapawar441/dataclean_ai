import Papa from 'papaparse'

export class CsvError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

export function validateCsvFilename(name) {
  if (name.length > 255 || /[\\/:\p{Cc}]/u.test(name)) throw new CsvError('Invalid CSV filename.')
  if (!/^.+\.csv$/i.test(name)) {
    throw new CsvError('Choose a file with a .csv extension.', 415)
  }
}

// Tabs and line endings are valid inside quoted cells.
// eslint-disable-next-line no-control-regex
export const hasUnsupportedControls = text => /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text)

function detectDelimiter(header) {
  const counts = new Map([[',', 0], [';', 0], ['\t', 0]])
  let quoted = false
  for (const char of header) {
    if (char === '"') quoted = !quoted
    if (!quoted && counts.has(char)) counts.set(char, counts.get(char) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0][0]
}

// PapaParse accepts some bare quotes in unquoted fields. Reject those as structural errors.
function validateQuotes(record, delimiter, line) {
  let quoted = false
  for (let i = 0; i < record.length; i++) {
    if (record[i] !== '"') continue
    if (quoted && record[i + 1] === '"') {
      i++
      continue
    }
    if (quoted ? i + 1 < record.length && record[i + 1] !== delimiter : i && record[i - 1] !== delimiter) {
      throw new CsvError(`Invalid quotation marks in record ${line}.`)
    }
    quoted = !quoted
  }
  if (quoted) throw new CsvError(`Unclosed quoted field in record ${line}.`)
}

// Consume UTF-8 byte chunks. Only the unfinished logical record crosses a chunk boundary.
export async function readCsv(chunks, limits, onRow, signal) {
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let parser, delimiter, columnNames
  let rowCount = 0
  let record = ''
  let quoted = false
  const previewRows = []

  function accept(raw) {
    if (!raw) return
    if (!parser) {
      if (raw.startsWith('%PDF-')) throw new CsvError('Choose a UTF-8 CSV file instead of a PDF.')
      delimiter = detectDelimiter(raw)
      parser = new Papa.Parser({ delimiter, newline: '\n' })
    }
    if (raw.includes('"')) validateQuotes(raw, delimiter, rowCount + 1)
    const { data, errors } = parser.parse(raw)
    if (errors.length || data.length !== 1) throw new CsvError(`Malformed CSV near record ${rowCount + 1}.`)
    const cells = data[0]
    if (!columnNames) {
      if (cells.length > limits.maxColumns) throw new CsvError(`Limit the CSV to ${limits.maxColumns} columns.`)
      const normalized = cells.map(name => name.trim().toLowerCase())
      if (normalized.includes('')) throw new CsvError('Column names cannot be empty.')
      if (new Set(normalized).size !== cells.length) throw new CsvError('Duplicate column names are not allowed.')
      columnNames = cells
      return
    }
    rowCount++
    if (cells.length !== columnNames.length) {
      throw new CsvError(`Row ${rowCount} has ${cells.length} fields. Expected ${columnNames.length}.`)
    }
    if (rowCount > limits.maxRows) throw new CsvError(`Limit the CSV to ${limits.maxRows} data rows.`)
    if (rowCount <= 10) previewRows.push(cells)
    return onRow?.(cells, rowCount, columnNames)
  }

  function decode(chunk) {
    try {
      return chunk ? decoder.decode(chunk, { stream: true }) : decoder.decode()
    } catch {
      throw new CsvError('Invalid encoding. Save your CSV as UTF-8.')
    }
  }

  for await (const bytes of chunks) {
    signal?.throwIfAborted()
    const text = decode(bytes)
    if (hasUnsupportedControls(text)) {
      throw new CsvError('Binary content is not allowed. Choose a UTF-8 CSV file.')
    }
    let start = 0
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '"') quoted = !quoted
      if (record.length + i - start > 65536) throw new CsvError('A CSV record exceeds 65,536 characters.')
      if (!quoted && (text[i] === '\n' || text[i] === '\r')) {
        let result = accept(record + text.slice(start, i))
        if (result?.then) result = await result
        if (result === false) return
        start = i + 1
        record = ''
      }
    }
    record += text.slice(start)
  }
  signal?.throwIfAborted()
  record += decode()
  if (record.length > 65536) throw new CsvError('A CSV record exceeds 65,536 characters.')
  if (quoted) throw new CsvError('Unclosed quoted field. Check your CSV quotation marks.')
  if (await accept(record) === false) return
  if (!columnNames) throw new CsvError('The CSV file is empty.')
  if (!rowCount) throw new CsvError('The file contains only headers. Include at least one data row.')
  return { delimiter, columnNames, columnCount: columnNames.length, rowCount, previewRows }
}
