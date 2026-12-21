import { formatFor, invalid, isNumericColumn, missing } from './rules.js'

function quantile(sorted, fraction) {
  const offset = (sorted.length - 1) * fraction
  const left = Math.floor(offset)
  const weight = offset - left
  return sorted[left] * (1 - weight) + sorted[Math.ceil(offset)] * weight
}

export function statistics(values) {
  if (!values.length) return { min: null, max: null, mean: null, median: null, standardDeviation: null }
  values.sort((a, b) => a - b)
  const min = values[0], max = values.at(-1)
  const scale = Math.max(Math.abs(min), Math.abs(max)) || 1
  const sum = values.reduce((total, n) => total + n, 0)
  // Scaling prevents overflow but can turn exact integer means into fractional CSV values.
  const mean = Number.isFinite(sum) ? sum / values.length :
    values.reduce((total, n) => total + n / scale, 0) / values.length * scale
  const variance = values.reduce((total, n) => total + (n / scale - mean / scale) ** 2, 0) / values.length
  return { min, max, mean, median: quantile(values, 0.5), standardDeviation: Math.sqrt(variance) * scale }
}

export function fences(sorted) {
  if (sorted.length < 4) return [-Infinity, Infinity]
  const q1 = quantile(sorted, 0.25), q3 = quantile(sorted, 0.75)
  return [q1 - 1.5 * (q3 - q1), q3 + 1.5 * (q3 - q1)]
}

export function profiler(name, type) {
  const format = formatFor(name, type)
  const isNumber = isNumericColumn(format, type)
  const isValidNumber = text => isNumber && !invalid(text, { format, type })
  const counts = new Map(), casing = new Map()
  const values = []
  let blanks = 0, low = -Infinity, high = Infinity

  function observe(raw) {
    if (missing(raw)) { blanks++; return }
    const text = raw.trim()
    counts.set(text, (counts.get(text) || 0) + 1)
    if (isValidNumber(text)) values.push(Number(text))
  }

  function finish(rows) {
    const stats = statistics(values)
    const bounds = fences(values)
    low = bounds[0]
    high = bounds[1]
    const frequency = []
    for (const [value, count] of counts) {
      if (type === 'String' || type === 'Mixed' || type === 'Boolean') {
        const key = value.toLowerCase()
        if (count > (counts.get(casing.get(key)) || 0)) casing.set(key, value)
      }
      if (frequency.length < 5 || count > frequency.at(-1).count) {
        frequency.push({ value: value.slice(0, 120), count })
        frequency.sort((a, b) => b.count - a.count)
        if (frequency.length > 5) frequency.pop()
      }
    }
    const uniqueCount = counts.size
    counts.clear()
    values.length = 0
    return { name, type, uniqueCount, missingCount: blanks, missingPercent: 100 * blanks / rows, frequency, ...stats }
  }

  return {
    format, type, observe, finish,
    inconsistent: text => (casing.get(text.toLowerCase()) ?? text) !== text,
    outlier: text => isValidNumber(text) && (Number(text) < low || Number(text) > high),
  }
}
