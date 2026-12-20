import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'

export const labels = {
  trim: 'Trim whitespace', fill: 'Fill missing values', case: 'Normalize capitalization',
  convert: 'Convert data type', date: 'Standardize dates', replace: 'Replace exact values',
  outliers: 'Handle outliers', rename: 'Rename column', deduplicate: 'Remove duplicates',
  removeRows: 'Remove selected rows', removeColumns: 'Remove selected columns', edit: 'Edit cell',
}

const choices = {
  fill: ['method', { mean: 'Mean', median: 'Median', mode: 'Mode', custom: 'Custom value' }],
  case: ['mode', { title: 'Title case', lower: 'Lowercase', upper: 'Uppercase' }],
  date: ['order', { YMD: 'Year / month / day', DMY: 'Day / month / year', MDY: 'Month / day / year' }],
  convert: ['target', { Integer: 'Integer', Decimal: 'Decimal', Boolean: 'Boolean' }],
  outliers: ['mode', { cap: 'Cap at IQR bounds', remove: 'Remove outlier rows' }],
}
const notes = {
  trim: 'Trim both ends and collapse repeated spaces or tabs.',
  date: 'Choose the source order. Valid dates become YYYY-MM-DD. Unrecognized dates stay unchanged.',
  convert: 'Only compatible values change. Numeric conversion may remove leading zeros. Check identifiers first.',
  deduplicate: 'Keep the first exact match across all columns and remove later copies.',
  outliers: 'Uses the same 1.5 × IQR boundaries as analysis. Requires four numeric values.',
  fill: 'Mean and median use numeric values only. Mode uses the most frequent trimmed value.',
  replace: 'Matches the entire cell, including spaces and case. An empty replacement clears matching cells.',
}

export function Options({ columns, selected, setSelected, checked, tool, setTool, apply }) {
  const [option, setOption] = useState('')
  const [from, setFrom] = useState('')
  const [value, setValue] = useState('')
  const [key, values] = choices[tool] || []
  const canUse = method => {
    if (tool !== 'fill' || method === 'custom') return true
    const required = method === 'mode' ? 'hasValues' : 'hasNumbers'
    return selected.every(n => columns[n - 1][required])
  }
  const choice = option && canUse(option) ? option : values && Object.keys(values).find(canUse)
  const columnTool = !['deduplicate', 'removeRows'].includes(tool)
  const target = tool === 'removeRows' ? 'rows ' + checked.join(', ') : tool === 'deduplicate' ? 'all rows' :
    selected.map(n => columns[n - 1]?.name).join(', ')
  const disabled = (columnTool && !selected.length) || (tool === 'rename' && selected.length !== 1) ||
    (tool === 'removeRows' && !checked.length)
  function submit(e) {
    e.preventDefault()
    const op = { type: tool }
    if (tool === 'rename') Object.assign(op, { column: selected[0], name: value })
    else if (columnTool) op.columns = selected
    if (key) op[key] = choice
    if (tool === 'removeRows') op.rows = checked
    if (tool === 'replace') Object.assign(op, { from, value })
    if (choice === 'custom') op.value = value
    apply(op, target)
  }
  return <form onSubmit={submit} className="panel min-w-0 space-y-4 p-4 text-sm sm:p-5">
    <h2 className="panel-title flex items-center gap-2"><SlidersHorizontal size={18} className="text-accent" />Cleaning options</h2>
    <label className="block">Operation
      <select className="field mt-1.5 w-full" value={tool} onChange={e => {
        setTool(e.target.value)
        setOption('')
        setValue('')
        setFrom('')
      }}>
        {Object.entries(labels).filter(([k]) => k !== 'edit').map(([k,v]) => <option key={k} value={k}>{v}</option>)}
      </select>
    </label>
    {columnTool && <div>
      <div className="mb-2 flex items-center justify-between">
        <span>Columns ({selected.length})</span>
        <button type="button" className="font-medium text-accent" onClick={() =>
          setSelected(selected.length === columns.length ? [] : columns.map((_, i) => i + 1))}>
          {selected.length === columns.length ? 'Clear' : 'Select all'}
        </button>
      </div>
      <div className="max-h-40 overflow-auto rounded-lg border border-border p-1">
        {columns.map(({ name, type }, i) => <label key={i} className="flex cursor-pointer items-center gap-2 rounded-md p-2 hover:bg-background">
          <input type="checkbox" checked={selected.includes(i + 1)} onChange={e => setSelected(e.target.checked ?
            [...selected, i + 1] : selected.filter(n => n !== i + 1))} />
          <span title={name} className="flex-1 truncate">{name}</span><span className="muted text-xs">{type}</span>
        </label>)}
      </div>
    </div>}
    {values && <label className="block">{tool === 'date' ? 'Source order' : 'Method'}
      <select className="field mt-1 w-full" value={choice} onChange={e => setOption(e.target.value)}>
        {Object.entries(values).map(([k,v]) => <option key={k} value={k} disabled={!canUse(k)}>{v}</option>)}
      </select>
    </label>}
    {tool === 'replace' && <label className="block">Find exact value<input className="field mt-1 w-full" value={from} onChange={e => setFrom(e.target.value)} /></label>}
    {(choice === 'custom' || ['rename', 'replace'].includes(tool)) && <label className="block">
      {tool === 'rename' ? 'New column name' : 'New value'}
      <input className="field mt-1 w-full" required={tool !== 'replace'} value={value} onChange={e => setValue(e.target.value)} />
    </label>}
    <p className="muted text-xs leading-5">{notes[tool] || (tool === 'rename' ? 'Select one column.' :
      tool === 'removeRows' ? 'Check the rows to remove in the preview.' : 'Applies to every row in selected columns.')}</p>
    <button className="action w-full" disabled={disabled}>Apply changes</button>
  </form>
}
