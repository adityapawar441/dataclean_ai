import { Issue } from '../models/Analysis.js'
import { stats } from './versions.js'

export function filename(item, suffix) {
  return item.originalName.replace(/\.csv$/i, '').replace(/[\\/:*?"<>|\p{Cc}]/gu, '_').slice(0, 80).toWellFormed() + suffix
}

function safeField(raw) {
  const quoted = raw.startsWith('"')
  const text = quoted ? raw.slice(1, -1) : raw
  if (!/^(?:[\p{White_Space}\p{Cc}\p{Cf}]*[=+@\-＝＋－＠]|[\t\r\n])/u.test(text)) return raw
  return '"\'' + text + '"'
}

// Validated CSV only. Keep original separators, quote escapes, BOM and line endings.
export async function* safeCsv(source, delimiter) {
  let field = '', quoted = false, first = true
  for await (const chunk of source) {
    let output = '', start = 0
    if (first && chunk[0] === '\ufeff') { output = '\ufeff'; start = 1 }
    first = false
    for (let i = start; i < chunk.length; i++) {
      const c = chunk[i]
      if (c === '"') quoted = !quoted
      if (quoted || (c !== delimiter && c !== '\r' && c !== '\n')) continue
      output += safeField(field + chunk.slice(start, i)) + c
      field = ''
      start = i + 1
    }
    field += chunk.slice(start)
    if (output) yield output
  }
  if (field) yield safeField(field)
}

export async function* analysisJson(item, run) {
  const data = { dataset: stats(item, run), analysis: run, operations: item.operations || [] }
  yield JSON.stringify(data).slice(0, -1) + ',"issues":['
  const cursor = Issue.find({ userId: item.userId, datasetId: item._id, analysisId: run._id })
    .select('-userId -datasetId -analysisId -__v -_id').sort({ _id: 1 }).lean().cursor()
  let first = true
  for await (const issue of cursor) {
    yield (first ? '' : ',') + JSON.stringify(issue)
    first = false
  }
  yield ']}'
}
