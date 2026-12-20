export const rules = {
  missing: ['missingValues', 'error', 'Supply the missing value or confirm it is optional.'],
  duplicate: ['duplicateRows', 'error', 'Compare this record with the original row.'],
  email: ['invalidFormats', 'error', 'Verify the email address and domain.'],
  date: ['invalidFormats', 'error', 'Use a valid calendar date in YYYY-MM-DD format.'],
  url: ['invalidFormats', 'error', 'Provide an absolute HTTP or HTTPS URL.'],
  number: ['invalidFormats', 'error', 'Check the decimal point, sign and digits.'],
  mismatch: ['typeMismatches', 'error', 'Verify the value against the inferred column type.'],
  whitespace: ['inconsistencies', 'warning', 'Review leading, trailing or repeated spaces.'],
  capitalization: ['inconsistencies', 'warning', 'Check casing against the most frequent spelling.'],
  outlier: ['outliers', 'warning', 'Verify the unusually low or high value.'],
  constant: ['constantColumns', 'warning', 'Check whether this column should vary.'],
}

export const missing = text => /^(?:null|n\/a)?$/i.test(text.trim())
export const numeric = text => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text) && Number.isFinite(Number(text))

function validDate(text) {
  return /^\d{4}-\d\d-\d\d$/.test(text) && Number.isFinite(Date.parse(text))
    && new Date(text).toISOString().startsWith(text)
}

function validUrl(text) {
  if (!/^https?:\/\/[^\s/]/i.test(text) || /\s/.test(text)) return false
  try { return Boolean(new URL(text).hostname) } catch { return false }
}

export function formatFor(name, type) {
  const header = name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ').toLowerCase()
  if (/\be ?mail\b/.test(header)) return 'email'
  if (/\bdate\b/.test(header)) return 'date'
  if (/\b(url|website|link|uri)\b/.test(header)) return 'url'
  if (/\b(price|amount|quantity|age|salary|spend|cost|revenue|balance|total|weight|height|numeric)\b/.test(header)) return 'number'
  if (type === 'Email' || type === 'Date') return type.toLowerCase()
}

export function isNumericColumn(format, type) {
  return format ? format === 'number' : type === 'Integer' || type === 'Decimal'
}

export function invalid(text, { format, type }) {
  if (format === 'email') return /^[^\s@.]+(?:\.[^\s@.]+)*@[^\s@.]+(?:\.[^\s@.]+)+$/.test(text) ? undefined : 'email'
  if (format === 'date') return validDate(text) ? undefined : 'date'
  if (format === 'url') return validUrl(text) ? undefined : 'url'
  if (isNumericColumn(format, type)) {
    if (!numeric(text)) return format === 'number' || /\d/.test(text) ? 'number' : 'mismatch'
    if (type === 'Integer' && !/^[+-]?\d+$/.test(text)) return 'mismatch'
  } else if (type === 'Boolean' && !/^(true|false|yes|no)$/i.test(text)) return 'mismatch'
}
