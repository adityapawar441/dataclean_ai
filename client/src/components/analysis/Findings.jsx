import { useCallback, useState } from 'react'
import { useResource } from '../../hooks/useDashboardSection'
import { getDatasets } from '../../services/datasets'
import { SectionResult } from '../dashboard/DashboardSkeleton'
import { SearchField } from '../dataset/DatasetFilters'
import TablePagination from '../dataset/TablePagination'
import StatusBadge from '../common/StatusBadge'
import { ColumnTypeBadge } from '../dataset/CSVPreviewTable'
import QualityBadge from '../dataset/QualityBadge'

const labels = {
  missing: 'Missing value', duplicate: 'Duplicate row', email: 'Invalid email', url: 'Invalid URL',
  date: 'Invalid date', number: 'Invalid number', mismatch: 'Type mismatch', whitespace: 'Whitespace',
  capitalization: 'Capitalization', outlier: 'Numeric outlier', constant: 'Constant column',
}
const stats = ['min', 'max', 'mean', 'median', 'standardDeviation']
function format(value) {
  if (value == null) return '—'
  const magnitude = Math.abs(value)
  return value.toLocaleString('en-US', {
    maximumSignificantDigits: 7,
    notation: magnitude >= 1e10 || (magnitude > 0 && magnitude < 1e-5) ? 'scientific' : 'standard',
  })
}

function profileCells(item) {
  return [
    <strong className="font-semibold">{item.name}</strong>,
    <span className="whitespace-nowrap"><ColumnTypeBadge type={item.type} /></span>,
    <QualityBadge value={item.qualityScore} />,
    format(item.uniqueCount),
    <span className="whitespace-nowrap">{format(item.missingCount)} ({Number(item.missingPercent.toFixed(2))}%)</span>,
    <div className="@min-[840px]:min-w-48">{item.frequency.map(({ value, count }, index) =>
      <div key={index}>{value} <span className="muted whitespace-nowrap">× {count}</span></div>)}{!item.frequency.length && '—'}</div>,
    ...stats.map(key => <span className="whitespace-nowrap">{format(item[key])}</span>),
  ]
}

function FindingValue({ item, names, expanded }) {
  if (item.issueType === 'duplicate') {
    return <details open={expanded}>
      <summary className="cursor-pointer font-medium text-accent">Row {item.row} values</summary>
      <div className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap">
        {JSON.parse(item.value).map((cell, i) =>
          <div key={i}><strong>{names[i]}</strong> {cell || '—'}</div>)}
      </div>
    </details>
  }
  return <div className="max-h-32 max-w-md overflow-auto whitespace-pre-wrap">
    {item.value.trim() ? item.value : <span className="muted italic">Empty</span>}
  </div>
}

function findingCells(item, names, duplicates) {
  return [
    item.row ?? 'All',
    ...(duplicates ? [item.originalRow] : [
      item.column ? names[item.column - 1] : 'Entire row',
      labels[item.issueType] + (item.originalRow ? ' of #' + item.originalRow : ''),
    ]),
    <StatusBadge tone={item.severity === 'error' ? 'error' : 'pending'}>{item.severity}</StatusBadge>,
    <FindingValue item={item} names={names} expanded={duplicates} />,
    item.suggestedAction,
  ]
}

export default function Findings({ dataset, tab, issueType }) {
  const profiles = tab === 1, duplicates = tab === 3
  const [filters, setFilters] = useState({ page: 1, limit: 10, search: '', ...(issueType && { issueType }), ...(duplicates && { issueType: 'duplicate' }) })
  const update = useCallback(changes => setFilters(old => {
    const next = { ...old, ...changes }
    for (const key of ['severity', 'issueType', 'column']) if (!next[key]) delete next[key]
    return next
  }), [])
  const resource = useResource(getDatasets, '/' + dataset._id + (profiles ? '/columns' : '/issues'), filters)
  const headings = profiles
    ? ['Column', 'Type', 'Quality', 'Unique', 'Missing', 'Top frequencies', 'Min', 'Max', 'Mean', 'Median', 'Std. deviation']
    : ['Row', ...(duplicates ? ['Original row'] : ['Column', 'Issue']), 'Severity', duplicates ? 'Record' : 'Value', 'Suggested action']
  return <>
    <div className="flex flex-wrap gap-2 max-sm:grid max-sm:grid-cols-2 max-sm:[&>label]:col-span-2 max-sm:[&>select]:px-2 max-sm:[&>select]:only-of-type:col-span-2">
      <SearchField label={profiles ? 'Search column or type' : 'Search values or rows'} update={update} />
      {tab === 2 && <>
        <select className="field sm:max-w-52" aria-label="Column" onChange={e => update({ column: e.target.value, page: 1 })}>
          <option value="">All columns</option>
          {dataset.columnNames.map((name, i) => <option key={i} value={i + 1}>{name}</option>)}
        </select>
        <select className="field" aria-label="Issue type" value={filters.issueType || ''} onChange={e => update({ issueType: e.target.value, page: 1 })}>
          <option value="">All issues</option>
          <option value="invalidFormats">All invalid formats</option>
          <option value="inconsistencies">All text inconsistencies</option>
          {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <select className="field" aria-label="Severity" onChange={e => update({ severity: e.target.value, page: 1 })}>
          <option value="">All severities</option><option value="error">Errors</option><option value="warning">Warnings</option>
        </select>
      </>}
      <select className="field" aria-label="Results per page" value={filters.limit}
        onChange={e => update({ limit: Number(e.target.value), page: 1 })}>
        {[10, 25, 50].map(n => <option key={n} value={n}>{n} per page</option>)}
      </select>
    </div>
    <SectionResult resource={resource} label="analysis results">{data => data.items.length ? <>
      <div className="table-frame @container" role="region" aria-label="Analysis results" tabIndex={0}>
        <table className={`block w-full text-left tabular-nums @min-[840px]:table ${profiles ? '@min-[840px]:[&_td]:px-2.5 @min-[840px]:[&_th]:px-2.5' : ''}`}>
          <thead className="@max-[840px]:sr-only"><tr>{headings.map(name =>
            <th key={name} className="whitespace-nowrap" scope="col">{name}</th>)}</tr></thead>
          <tbody className="block @min-[840px]:table-row-group">{data.items.map(item => {
            const cells = profiles ? profileCells(item) : findingCells(item, dataset.columnNames, duplicates)
            return <tr key={profiles ? item.column : item._id}
              className="block border-border @max-[840px]:border-b @max-[840px]:py-2 @min-[840px]:table-row">
              {cells.map((cell, i) => <td key={headings[i]}
                className="grid grid-cols-[35%_minmax(0,1fr)] items-baseline gap-2 wrap-anywhere @max-[840px]:border-0 @max-[840px]:px-3 @max-[840px]:py-1 @min-[840px]:table-cell">
                <span aria-hidden="true" className="muted text-xs @min-[840px]:hidden">{headings[i]}</span>
                <div>{cell}</div>
              </td>)}
            </tr>
          })}</tbody>
        </table>
      </div>
      <TablePagination data={data} update={update} noun={profiles ? 'columns' : 'findings'} />
    </> : <p className="muted py-10 text-center">No matching {profiles ? 'columns' : duplicates ? 'duplicates' : 'issues'}.</p>}</SectionResult>
  </>
}
