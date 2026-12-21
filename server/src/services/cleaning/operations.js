import { z } from 'zod'
import { hasUnsupportedControls } from '../../../../shared/csv.mjs'
import { ApiError } from '../../middleware/errorHandler.js'
import { columnSampler } from '../inferColumns.js'
import { formatFor, isNumericColumn, missing, numeric, invalid } from '../analysis/rules.js'
import { statistics, fences } from '../analysis/profile.js'

const index = z.number().int().positive()
const text = z.string().max(65536).refine(value => value.isWellFormed() && !hasUnsupportedControls(value))
const columns = z.array(index).min(1).max(200)
const spec = (type, fields = {}) => z.strictObject({ type: z.literal(type), ...fields })
export const operation = z.discriminatedUnion('type', [
  spec('deduplicate'), spec('removeRows', { rows: z.array(index).min(1).max(10000) }),
  spec('removeColumns', { columns }), spec('rename', { column: index, name: text }),
  spec('edit', { row: index, column: index, value: text }),
  spec('replace', { columns, from: text, value: text }),
  spec('trim', { columns }),
  spec('case', { columns, mode: z.enum(['upper', 'lower', 'title']) }),
  spec('fill', { columns, method: z.enum(['mean', 'median', 'mode', 'custom']), value: text.optional() }),
  spec('convert', { columns, target: z.enum(['Integer', 'Decimal', 'Boolean']) }),
  spec('date', { columns, order: z.enum(['YMD', 'DMY', 'MDY']) }),
  spec('outliers', { columns, mode: z.enum(['cap', 'remove']) }),
])

function check(condition, message) {
  if (!condition) throw new ApiError(400, message)
}

export function infer(table) {
  const sampler = columnSampler()
  table.rows.slice(0, 1000).forEach((row, i) => sampler.observe(row.cells, i + 1, table.names))
  return sampler.results()
}

function dateValue(value, order) {
  const input = value.trim()
  if (!invalid(input, { format: 'date' })) return input
  const parts = input.split(/[./-]/)
  if (parts.length !== 3 || !parts.every(p => /^\d+$/.test(p))) return value
  const [y, m, d] = [...'YMD'].map(key => parts[order.indexOf(key)])
  const iso = [y, m.padStart(2, '0'), d.padStart(2, '0')].join('-')
  return invalid(iso, { format: 'date' }) ? value : iso
}

function convert(value, target) {
  const input = value.trim()
  if (target === 'Boolean') {
    if (/^(true|yes|1)$/i.test(input)) return 'true'
    if (/^(false|no|0)$/i.test(input)) return 'false'
  } else if (numeric(input)) {
    const n = Number(input)
    if (Number.isSafeInteger(n) && /^[+-]?\d+(?:\.0*)?$/.test(input)) return String(n)
    if (target === 'Decimal' && /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(input)) {
      return input.replace(/^\+/, '').replace(/^(-?)0+(?=\d)/, '$1').replace(/^(-?)\./, '$10.').replace(/\.$/, '')
    }
  }
  return value
}

function rewrite(op, table, i, type, remove, validateCandidates) {
  const name = table.names[i], format = formatFor(name, type)
  const values = () => table.rows.map(r => r.cells[i].trim()).filter(v => !missing(v))
  const valid = value => !invalid(value, { type, format })
  const compatible = condition => check(condition, 'Incompatible operation for ' + name + ' (' + type + ').')
  if (op.type === 'replace') return v => v === op.from ? op.value : v
  if (op.type === 'trim') return v => v.trim().replace(/[ \t]{2,}/g, ' ')
  if (op.type === 'case') {
    compatible(['String', 'Mixed', 'Boolean'].includes(type) && !format)
    return v => op.mode === 'upper' ? v.toUpperCase() : op.mode === 'lower' ? v.toLowerCase() :
      v.toLowerCase().replace(/(^|\s)\p{L}/gu, letter => letter.toUpperCase())
  }
  if (op.type === 'date') {
    compatible(format === 'date' || (!format && ['String', 'Mixed'].includes(type)))
    return v => dateValue(v, op.order)
  }
  if (op.type === 'convert') {
    compatible((!format || (format === 'number' && op.target !== 'Boolean')) &&
      (op.target === 'Boolean' || type !== 'Boolean'))
    return v => convert(v, op.target)
  }
  if (op.type === 'outliers' || ['mean', 'median'].includes(op.method)) {
    compatible(isNumericColumn(format, type))
    const numbers = values().filter(validateCandidates ? valid : numeric).map(Number)
    check(numbers.length, 'No numeric values available in ' + name + '.')
    const stats = statistics(numbers)
    if (op.type === 'fill') {
      const result = stats[op.method]
      check(Number.isFinite(result), 'Cannot calculate a finite fill value.')
      return v => missing(v) ? String(result) : v
    }
    check(numbers.length >= 4, 'IQR needs at least four numeric values.')
    const [low, high] = fences(numbers)
    return (v, row) => {
      const s = v.trim(), n = Number(s)
      if (!numeric(s) || invalid(s, { type, format }) || (n >= low && n <= high)) return v
      if (op.mode === 'remove') remove.add(row)
      return String(Math.min(high, Math.max(low, n)))
    }
  }
  let fill = op.value
  if (op.method === 'mode') {
    const counts = new Map()
    for (const v of values()) {
      if (!validateCandidates || valid(v)) counts.set(v, (counts.get(v) || 0) + 1)
    }
    let best = 0
    for (const [v, count] of counts) if (count > best) { fill = v; best = count }
    check(best, 'No valid populated values for mode.')
  } else {
    check(fill != null && !missing(fill), 'Enter a non-missing fill value.')
    compatible(valid(fill.trim()))
  }
  return v => missing(v) ? fill : v
}

// Positions are one-based within the revision the user viewed.
export function transform(table, op, byteLimit, { validateCandidates = true } = {}) {
  const { rows, names } = table
  const selected = new Set((op.columns || (op.column ? [op.column] : [])).map(n => n - 1))
  for (const i of selected) check(i < names.length, 'Column no longer exists.')
  const remove = new Set()
  let changed = 0
  function set(row, i, value) {
    const old = row.cells[i]
    if (old === value) return
    table.bytes += Buffer.byteLength(value) - Buffer.byteLength(old)
    check(table.bytes <= byteLimit, 'Working copy exceeds the configured file size.')
    row.cells[i] = value
    changed++
  }
  if (op.type === 'removeColumns') {
    check(selected.size < names.length, 'Keep at least one column.')
    const keep = (_, i) => !selected.has(i)
    table.names = names.filter(keep)
    table.sources = table.sources.filter(keep)
    for (const row of rows) row.cells = row.cells.filter(keep)
    changed = selected.size
  } else if (op.type === 'rename') {
    const name = op.name.trim()
    check(name && !names.some((n, i) => i !== op.column - 1 && n.trim().toLowerCase() === name.toLowerCase()),
      'Use a unique, non-empty column name.')
    if (name !== names[op.column - 1]) changed++
    names[op.column - 1] = name
  } else if (op.type === 'edit') {
    check(op.row <= rows.length, 'Row no longer exists.')
    set(rows[op.row - 1], op.column - 1, op.value)
  } else if (op.type === 'removeRows') {
    for (const n of op.rows) {
      check(n <= rows.length, 'Row no longer exists.')
      remove.add(rows[n - 1])
    }
  } else if (op.type === 'deduplicate') {
    const seen = new Set()
    for (const row of rows) {
      const key = JSON.stringify(row.cells)
      if (seen.has(key)) remove.add(row)
      else seen.add(key)
    }
  } else {
    const types = infer(table)
    for (const i of selected) {
      const update = rewrite(op, table, i, types[i].type, remove, validateCandidates)
      for (const row of rows) {
        const value = update(row.cells[i], row)
        if (!remove.has(row)) set(row, i, value)
      }
    }
  }
  if (remove.size) {
    check(remove.size < rows.length, 'Keep at least one row.')
    table.rows = rows.filter(row => !remove.has(row))
    changed = remove.size
  }
  if (remove.size || op.type === 'removeColumns') {
    table.bytes = table.rows.reduce((size, row) => size + Buffer.byteLength(row.cells.join(',')) + 1, 0)
  }
  check(changed, 'No matching changes. Check the selection and values.')
  return changed
}
