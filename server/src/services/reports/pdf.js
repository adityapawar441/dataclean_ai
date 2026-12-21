import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import { changes, stats } from '../versions.js'

const ink = '#122341', muted = '#49617E', blue = '#245EDB', teal = '#087D73'
const labels = {
  missingValues: ['Missing cells', 'Check blanks and missing markers against the original source.'],
  duplicateRows: ['Duplicate rows', 'Compare exact repeats with the first occurrence before removing them.'],
  invalidFormats: ['Invalid formats', 'Review email, date, URL and numeric formats in the flagged cells.'],
  typeMismatches: ['Type mismatches', 'Check inferred types and correct incompatible values.'],
  inconsistencies: ['Text inconsistencies', 'Review spacing and capitalization across repeated values.'],
  outliers: ['Numeric outliers', 'Verify unusual values before applying IQR capping or removal.'],
  constantColumns: ['Constant columns', 'Check whether fields with one populated value should vary.'],
}
const pct = n => n == null ? 'N/A' : n + '%'
const num = n => n == null ? 'N/A' : n.toLocaleString('en-US', { maximumSignificantDigits: 8 })
const points = n => n == null ? 'N/A' : (n > 0 ? '+' : '') + n + ' pp'
const countChange = (reduction, decrease) => reduction > 0 ? num(reduction) + ' ' + decrease :
  reduction < 0 ? num(-reduction) + ' more' : '0'
// Built-in PDF fonts are Latin-1. Keep other code points identifiable.
const printable = s => String(s).replace(/\s+/gu, ' ').replace(/[^\x20-\x7e\xa0-\xff]/gu,
  c => '[U+' + c.codePointAt(0).toString(16).toUpperCase() + ']')

export function generatePdf(item, run, date, comparison, diagnostics = []) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  const title = comparison ? 'Version comparison' : 'Data quality report'
  const info = stats(item, run), counts = info.issueSummary
  const before = comparison?.before || item.baseline
  const width = doc.internal.pageSize.getWidth(), end = width - 40
  const total = info.findings
  const entries = Object.entries(labels).map(([key, [label, advice]]) => ({ label, advice, n: counts[key] ?? 0 }))
  doc.setProperties({ title: printable(title + ' - ' + info.name), author: 'DataClean' })
  function text(value, x, y, size = 10, color = ink, bold = false, align = 'left') {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color)
    doc.text(printable(value), x, y, { align })
  }
  let y = 76
  function room(h) {
    if (y + h > 780) { doc.addPage(); y = 78 }
  }
  function section(label, height = 78) {
    room(height)
    text(label, 40, y, 14, ink, true)
    y += 13
  }
  function paragraph(value, size = 10) {
    const lines = doc.setFont('helvetica','normal').setFontSize(size).splitTextToSize(printable(value), width - 82)
    for (const line of lines) {
      room(size + 5)
      text(line, 40, y, size, muted)
      y += size + 5
    }
    y += 8
  }
  function table(head, body, widths = []) {
    autoTable(doc, { head: [head], body, startY: y, theme: 'plain', margin: { left: 40, right: 40, top: 64, bottom: 62 },
      styles: { fontSize: 9, cellPadding: 6, textColor: ink, overflow: 'linebreak', valign: 'middle' },
      columnStyles: Object.fromEntries(widths.slice(1).map((cellWidth, i) => [i + 1, { cellWidth }])),
      headStyles: { fillColor: ink, textColor: '#ffffff', fontStyle: 'bold' },
      alternateRowStyles: { fillColor: '#F0F5FC' }, rowPageBreak: 'avoid', showHead: 'everyPage' })
    y = doc.lastAutoTable.finalY + 28
  }
  text(title, 40, y + 5, 24, ink, true)
  y += 26
  paragraph(info.name, 12)
  room(130)
  doc.setFillColor('#EFF5FF').roundedRect(40,y, width - 80,66,7,7,'F')
  const cards = [['QUALITY', pct(info.qualityScore)], ['GRADE', info.grade || 'N/A'], ['ROWS', num(info.rows)], ['COLUMNS', num(info.columns)]]
  cards.forEach(([k,v],i) => { text(k, 55+i*128, y+20, 8, muted,true); text(v, 55+i*128, y+46,17,i ? ink : blue,true) })
  y += 90
  section('Executive summary')
  y += 3
  paragraph(num(total) + ' findings across ' + num(run.affectedRows) + ' affected rows. The checks found ' +
    num(run.errorCount) + ' errors and ' + num(run.warnings) + ' warnings. File size is ' + num(info.bytes) + ' bytes. ' +
    'Column-wide warnings are counted separately from affected rows.')
  y += 7
  section('Score breakdown')
  table(['Metric','Base weight','Affected','Eligible','Score'], Object.entries(info.breakdown || {}).map(([key,m]) =>
    [key[0].toUpperCase()+key.slice(1), pct(m?.weight), num(m?.affected), num(m?.total), pct(m?.score)]))
  section('Issue distribution', 200)
  y += 9
  for (const [i, { label, n }] of entries.entries()) {
    text(label,40,y,10)
    doc.setFillColor('#E6EDF7').roundedRect(169,y-7,275,8,3,3,'F')
    if (n) doc.setFillColor(i < 4 ? blue : teal).rect(169,y-7,275*n/total,8,'F')
    text(num(n), 503,y,9,ink,true,'right')
    text((total ? 100*n/total : 0).toFixed(1)+'%',end,y,9,muted,false,'right')
    y += 18
  }
  paragraph(num(counts.missingValues) + ' missing cells out of ' + num(info.rows * info.columns) + '. ' +
    num(counts.duplicateRows) + ' exact duplicate rows after the first match. Blue bars show errors and teal bars show warnings.',9)
  y += 6
  section('Recommended actions')
  const actions = entries.filter(e => e.n).sort((a,b) => b.n-a.n)
  if (!actions.length) paragraph('No findings. Repeat the checks after the next update.')
  else paragraph(actions.slice(0,3).map(e => e.advice).join(' '))

  doc.addPage()
  y = 80
  section(comparison ? 'Before and after' : 'Cleaning impact')
  y += 5
  if (before) {
    const delta = changes(before, info)
    paragraph('Before - ' + before.name)
    paragraph('After - ' + info.name)
    table(['Measure','Before','After','Change'], [
      ['Quality', pct(before.qualityScore), pct(info.qualityScore), points(delta.improvement)],
      ['Records',num(before.rows),num(info.rows),num(info.rows-before.rows)],
      ['Columns',num(before.columns),num(info.columns),num(info.columns-before.columns)],
      ['Missing cells',num(before.issueSummary.missingValues),num(counts.missingValues),countChange(delta.missingResolved, 'resolved')],
      ['Duplicates',num(before.issueSummary.duplicateRows),num(counts.duplicateRows),countChange(delta.duplicateReduction, 'fewer')],
      ...['validity','consistency'].map(k => [k[0].toUpperCase()+k.slice(1),pct(before.breakdown?.[k]?.score),
        pct(info.breakdown?.[k]?.score),points(delta[k])]),
    ])
    if (comparison) {
      const r = comparison.records
      paragraph(r ? 'Stable row IDs show ' + num(r.added) + ' added, ' + num(r.removed) + ' removed and ' +
        num(r.modified) + ' modified records across shared columns.' : 'No shared row identifiers for these versions.')
    }
  } else paragraph('No prior cleaning snapshot is available for this version.')
  y += 6
  section('Cleaning operations on this version')
  if (item.operations?.length) table(['Step','Operation','Target','Changed','Applied (UTC)'],item.operations.map((op,i) =>
    [String(i+1), [op.type, op.method].filter(Boolean).join(' / '), op.row ? 'Row '+op.row : op.columns?.length ?
      'Columns '+op.columns.join(', ') : 'Rows',num(op.changed), op.at ? new Date(op.at).toISOString().slice(0,16).replace('T',' ') : 'N/A']))
  else { y += 4; paragraph('No cleaning operations recorded.'); y += 6 }
  section('Invalid formats and outliers')
  y += 4
  paragraph(num(counts.invalidFormats) + ' invalid formats and ' + num(counts.typeMismatches) +
    ' type mismatches. ' + num(counts.outliers) + ' values fell outside the 1.5 x IQR bounds. Outliers do not affect the quality score.')
  y += 6
  if (diagnostics.length) {
    const names = { email:'Invalid email', number:'Invalid number', date:'Invalid date', url:'Invalid URL',
      mismatch:'Type mismatch', outlier:'Numeric outlier' }
    table(['Column','Finding','Count','First row'],diagnostics.map(d =>
      [printable(item.columnNames[d._id.column-1]), names[d._id.type],num(d.count),num(d.first)]), [230,135,75,75])
  }
  section('Column profiles', 165)
  table(['Column','Type','Distinct','Missing','Missing %','Quality'], run.columnProfiles.map((p,i) =>
    [printable(p.name),p.type,num(p.uniqueCount),num(p.missingCount),pct(Number(p.missingPercent.toFixed(2))),pct(run.columnQuality?.[i]?.qualityScore)]),
    [160,70,70,65,80,70])
  const numeric = run.columnProfiles.filter(p => p.mean != null)
  if (numeric.length) {
    section('Numeric statistics')
    table(['Column','Min','Max','Mean','Median','Std. dev.'], numeric.map(p => [printable(p.name),
      ...[p.min,p.max,p.mean,p.median,p.standardDeviation].map(num)]), [130,77,77,77,77,77])
  }
  const pages = doc.getNumberOfPages()
  for (let i=1; i<=pages; i++) {
    doc.setPage(i)
    doc.setFillColor(blue).roundedRect(40,21,21,21,5,5,'F')
    text('D',45,36,13,'#FFFFFF',true)
    text('DataClean',69,36,14,ink,true)
    text('Generated ' + date.toISOString().slice(0,16).replace('T',' ') + ' UTC',end,35,9,muted,false,'right')
    doc.setDrawColor('#D6E1F0').line(40,52,end,52).line(40,798,end,798)
    text(title,40,818,9,muted)
    text('Page '+i+' of '+pages,end,818,9,muted,false,'right')
  }
  return Buffer.from(doc.output('arraybuffer'))
}
