import { missing, numeric } from './analysis/rules.js'

const sampleLimit = 1000
const threshold = 0.8
const identifier = /(?:^|[\s_-])(?:id|zip|phone|mobile|tel|postal|postcode|identifier)(?:$|[\s_-]|code|number)|(?:Id|ID|Phone|ZipCode)$/

function detect(value, protectNumber) {
  if (/^(true|false|yes|no)$/i.test(value)) return 'Boolean'
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Email'
  if (/^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().startsWith(value)) return 'Date'
  if (protectNumber || /^[+-]?0\d/.test(value) || /^\+?\d{10,}$/.test(value)) return 'String'
  if (/^[+-]?\d+$/.test(value)) return 'Integer'
  if (numeric(value)) return 'Decimal'
  return 'String'
}

export function columnSampler() {
  let columns
  function observe(row, index, names) {
    if (index > sampleLimit) return
    columns ??= names.map(name => ({
      protect: identifier.test(name.trim().toLowerCase()) || identifier.test(name),
      counts: new Map(), total: 0, samples: [],
    }))
    row.forEach((raw, i) => {
      const value = raw.trim()
      if (missing(value)) return
      const column = columns[i]
      const type = detect(value, column.protect)
      column.counts.set(type, (column.counts.get(type) ?? 0) + 1)
      column.total++
      if (column.samples.length < 3 && !column.samples.includes(raw)) column.samples.push(raw.slice(0, 120))
    })
  }

  function results() {
    return columns.map(({ counts, total, samples }) => {
      if (!total) return { type: 'Empty', confidence: 100, samples }
      if (counts.has('Decimal') && counts.has('Integer')) {
        counts.set('Decimal', counts.get('Decimal') + counts.get('Integer'))
        counts.delete('Integer')
      }
      const [type, count] = [...counts].sort((a, b) => b[1] - a[1])[0]
      const ratio = count / total
      return { type: ratio >= threshold ? type : 'Mixed', confidence: Math.round(ratio * 100), samples }
    })
  }
  return { observe, results }
}
