import { AlertCircle, PencilLine } from 'lucide-react'
import TablePagination from '../dataset/TablePagination'

const issueNames = {
  email: 'Invalid email', url: 'Invalid URL', number: 'Invalid number', date: 'Invalid date',
  mismatch: 'Type mismatch', missing: 'Missing value', outlier: 'Numeric outlier',
  whitespace: 'Extra spaces', capitalization: 'Inconsistent case', duplicate: 'Duplicate row', constant: 'Constant column',
}

export function Sheet({ data, edit, checked, setChecked, selected, setSelected, paginate }) {
  const { rows, columns } = data
  const all = rows.every(r => checked.includes(r.index))
  return <section className="panel min-w-0 space-y-4 p-3 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="panel-title">Working copy</h2>
      <div className="muted flex flex-wrap items-center gap-3 text-xs">
        <span className="inline-flex items-center gap-1"><AlertCircle size={14} className="text-amber-600" />Issue</span>
        <span className="inline-flex items-center gap-1"><PencilLine size={14} className="text-accent" />Modified</span>
        <select className="field" value={data.limit} aria-label="Rows per page" onChange={e => paginate(1, Number(e.target.value))}>
          {[10,25,50].map(n => <option key={n} value={n}>{n} rows</option>)}
        </select>
      </div>
    </div>
    <div className="table-frame" role="region" aria-label="Editable records" tabIndex={0}>
      <table className="w-full whitespace-nowrap">
        <thead><tr>
          <th className="left-0 z-20!"><input type="checkbox" aria-label="Select page" checked={all}
            onChange={() => setChecked(all ? [] : rows.map(r => r.index))} /></th>
          <th>#</th>
          {columns.map(({ name, type, original }, i) => <th key={i} scope="col">
            <button className={'block max-w-52 truncate hover:underline ' + (selected.includes(i + 1) ? 'text-accent' : '')}
              title={name} aria-pressed={selected.includes(i + 1)} onClick={() => setSelected([i + 1])}>
              {name}{name !== original && ' *'}
            </button>
            <span className="muted text-xs font-normal">{type}</span>
          </th>)}
        </tr></thead>
        <tbody>{rows.map(row => <tr key={row.index}>
          <td className="sticky left-0 z-[1] bg-surface"><input type="checkbox" aria-label={'Select row ' + row.index}
            checked={checked.includes(row.index)} onChange={e => setChecked(e.target.checked ?
              [...checked, row.index] : checked.filter(n => n !== row.index))} /></td>
          <td className="muted tabular-nums" title={'Original row ' + row.sourceRow}>{row.index}</td>
          {row.cells.map((cell, i) => {
            const issues = [...(row.issues[0] || []), ...(row.issues[i+1] || [])].map(key => issueNames[key])
            const modified = Object.hasOwn(row.originals, i+1)
            const label = 'Edit ' + columns[i].name + ', row ' + row.index
            return <td key={i} className={'p-0! ' + (issues.length ? 'bg-amber-50 dark:bg-amber-950/50' : modified ? 'bg-active' : '')}>
              <button onClick={() => edit(row, i, issues)} title={issues.join(', ') || label}
                aria-label={[label, cell || 'Empty', ...issues, modified && 'Modified'].filter(Boolean).join(', ')}
                className="flex w-full min-w-32 items-center gap-2 px-4 py-3 text-left hover:bg-active focus-visible:-outline-offset-2">
                {issues.length > 0 && <AlertCircle size={14} className="shrink-0 text-amber-700 dark:text-amber-300" />}
                {modified && <PencilLine size={14} className="shrink-0 text-accent" />}
                <span className="max-w-52 truncate whitespace-pre">{cell.trim() ? cell : <i className="muted">Empty</i>}</span>
              </button>
            </td>
          })}
        </tr>)}</tbody>
      </table>
    </div>
    <TablePagination data={data} update={({page}) => paginate(page)} noun="rows" />
    <p className="muted text-xs">Select a cell to edit it or a heading to target that column. Row selections apply to this page.</p>
  </section>
}

const suggestions = {
  missing: 'Fill missing values', duplicate: 'Remove duplicate rows', whitespace: 'Trim extra spaces',
  capitalization: 'Normalize case', outlier: 'Review numeric outliers', date: 'Standardize dates',
}
const tools = { missing: 'fill', duplicate: 'deduplicate', whitespace: 'trim', capitalization: 'case', outlier: 'outliers', date: 'date' }

export function Suggestions({ data, choose }) {
  return <div className="panel p-4 sm:p-5">
    <h2 className="panel-title mb-2">Suggested actions</h2>
    {!data.after.findings && <p className="muted text-sm">No issues detected.</p>}
    {Object.entries(data.first).map(([key, { row, column }]) => {
      const target = data.columns[column - 1]
      // Case can carry meaning in formatted fields such as URL paths.
      const review = key === 'capitalization' && target?.format
      return <button key={key} onClick={() => choose(review ? null : tools[key], row, column, issueNames[key])}
        className="block w-full border-b border-border py-2.5 text-left text-sm last:border-0 hover:text-accent">
        <span className="font-medium">{review ? 'Review inconsistent case' : suggestions[key] || 'Review ' + issueNames[key].toLowerCase()}</span>
        <span className="muted mt-1 block truncate text-xs">{target?.name ?? 'All columns'}{row && ' · Row ' + row}</span>
      </button>
    })}
  </div>
}
