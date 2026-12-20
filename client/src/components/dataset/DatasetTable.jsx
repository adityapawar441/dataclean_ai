import { Eye, FileSpreadsheet, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import StatusBadge from '../common/StatusBadge'
import AnalyzeButton from '../analysis/AnalyzeButton'
import CleanButton from '../cleaning/CleanButton'
import { fileSize, number } from '../../utils/dashboard'

export function DatasetStatus({ status }) {
  const tones = { uploaded: 'success', analyzed: 'success', cleaned: 'success', failed: 'error', processing: 'pending' }
  return <StatusBadge tone={tones[status]}><span className="capitalize">{status}</span></StatusBadge>
}

export function uploadDate(item) {
  return new Date(item.uploadedAt || item.createdAt).toLocaleDateString('en-US', { dateStyle: 'medium' })
}

const labels = ['Dataset Name', 'Rows', 'Columns', 'File Size', 'Status', 'Uploaded Date', 'Actions']

export default function DatasetTable({ items, remove, cleaning }) {
  return (
    <div className="table-frame @container">
      <table className="block w-full whitespace-nowrap @min-[880px]:table @min-[880px]:@max-[1020px]:[&_td]:px-2.5 @min-[880px]:@max-[1020px]:[&_th]:px-2.5">
        <thead className="@max-[880px]:sr-only">
          <tr>{labels.map(label => <th key={label} scope="col">{label}</th>)}</tr>
        </thead>
        <tbody className="block @min-[880px]:table-row-group">
          {items.map(item => {
            const url = '/datasets/' + item._id
            const values = [
              <Link className="flex min-w-0 items-center gap-2 font-semibold hover:text-accent" to={cleaning ? '/cleaning/' + item._id : url}>
                <FileSpreadsheet size={18} className="shrink-0 text-success" />
                <span className="truncate @min-[880px]:max-w-32 @min-[1020px]:max-w-44" title={item.originalName}>{item.originalName}</span>
              </Link>,
              number(item.rowCount), number(item.columnCount), fileSize(item.fileSize),
              <DatasetStatus status={item.status} />, uploadDate(item),
              <div className="flex gap-1 @max-[350px]:w-full @max-[350px]:justify-end">
                {!cleaning && <AnalyzeButton item={item} compact={Boolean(remove)} />}
                {(cleaning || remove) && <CleanButton item={item} compact={!cleaning} />}
                <Link className="icon-button" title="View Dataset" aria-label={'View ' + item.originalName} to={url}><Eye size={18} /></Link>
                {remove && <button className="icon-button text-error disabled:opacity-50" disabled={item.status === 'processing'}
                  title="Delete Dataset" aria-label={'Delete ' + item.originalName}
                  onClick={() => remove(item)}><Trash2 size={17} /></button>}
              </div>,
            ]
            return <tr key={item._id} className="block border-border @max-[880px]:border-b @min-[880px]:table-row">
              {values.map((value, i) => (
                <td key={labels[i]} className="flex items-center justify-between gap-2 @max-[880px]:border-0 @max-[880px]:py-2 @min-[880px]:table-cell">
                  {i > 0 && <span className={`muted @min-[880px]:hidden ${i === labels.length - 1 ? '@max-[350px]:sr-only' : ''}`}>{labels[i]}</span>}{value}
                </td>
              ))}
            </tr>
          })}
        </tbody>
      </table>
    </div>
  )
}
