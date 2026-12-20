import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

export function ColumnTypeBadge({ type }) {
  return <span className="rounded-md bg-active px-2 py-1 text-xs font-medium text-accent">{type}</span>
}

function ValueDialog({ value, close }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} onCancel={close} aria-label="Full cell value"
      className="panel m-auto w-[min(540px,92vw)] p-5 text-text-primary backdrop:bg-slate-950/50">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="panel-title">Cell value</h3>
        <button className="icon-button" onClick={close} aria-label="Close cell"><X size={18} /></button>
      </div>
      <p className="max-h-[60vh] overflow-auto text-sm wrap-anywhere whitespace-pre-wrap">{value}</p>
    </dialog>
  )
}

export default function CSVPreviewTable({ names, types, rows }) {
  const [full, setFull] = useState(null)
  return (
    <div className="table-frame" role="region" aria-label="CSV records" tabIndex={0}>
      <table className="w-full text-left whitespace-nowrap">
        <thead>
          <tr>
            <th scope="col" className="w-12">#</th>
            {names.map((name, index) => (
              <th key={index} scope="col">
                <span className="block max-w-60 truncate" title={name}>{name}</span>
                {types && <div className="mt-1.5"><ColumnTypeBadge type={types[index].type} /></div>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ index, cells }) => (
            <tr key={index}>
              <td className="text-text-secondary tabular-nums">{index}</td>
              {cells.map((value, i) => (
                <td key={i} className={value.trim() ? '' : 'bg-amber-50/70 dark:bg-amber-500/10'}>
                  {value.trim() ? (
                    <button className="block max-w-60 truncate rounded text-left whitespace-pre hover:text-accent"
                      title="View full cell" onClick={() => setFull(value)}>{value}</button>
                  ) : <span className="text-xs text-amber-800 italic dark:text-amber-300">Empty</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {full !== null && <ValueDialog value={full} close={() => setFull(null)} />}
    </div>
  )
}
