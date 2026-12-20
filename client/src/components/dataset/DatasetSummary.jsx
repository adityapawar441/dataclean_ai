import { Columns3, File, Rows3, Tags } from 'lucide-react'
import { fileSize, number } from '../../utils/dashboard'

export default function DatasetSummary({ item }) {
  const cards = [
    ['Total Rows', number(item.rowCount), Rows3],
    ['Total Columns', number(item.columnCount), Columns3],
    ['File Size', fileSize(item.fileSize), File],
    ['Detected Types', new Set(item.columnTypes.map(c => c.type)).size, Tags],
  ]
  return (
    <dl className="metric-grid">
      {cards.map(([title, value, Icon]) => (
        <div key={title} className="panel p-4 sm:p-5">
          <dt className="muted flex items-center justify-between gap-1 text-sm font-medium">
            {title}<Icon size={18} className="shrink-0 text-accent" />
          </dt>
          <dd className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
