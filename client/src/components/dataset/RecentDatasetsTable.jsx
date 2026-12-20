import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Eye, FileSpreadsheet, Search, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import StatusBadge from '../common/StatusBadge'
import QualityBadge from './QualityBadge'
import { SectionResult } from '../dashboard/DashboardSkeleton'
import { fileSize, number } from '../../utils/dashboard'

const fields = [
  ['originalName', 'Dataset name'], ['fileSize', 'File size'], ['rowCount', 'Rows'],
  ['columnCount', 'Columns'], ['qualityScore', 'Quality score'], ['status', 'Status'], ['createdAt', 'Uploaded'],
]
const tones = { analyzed: 'success', cleaned: 'success', failed: 'error', processing: 'pending' }

function cells(item) {
  return {
    originalName: (
      <span className="flex min-w-0 items-center gap-2 font-medium">
        <FileSpreadsheet className="shrink-0 text-green-600" size={18} />
        <Link to={`/datasets/${item._id}`} className="truncate hover:text-accent hover:underline" title={item.originalName}>{item.originalName}</Link>
      </span>
    ),
    fileSize: fileSize(item.fileSize),
    rowCount: number(item.rowCount),
    columnCount: number(item.columnCount),
    qualityScore: <QualityBadge value={item.analyzedAt && ['analyzed', 'cleaned', 'processing'].includes(item.status) ? item.qualityScore : null} />,
    status: <StatusBadge tone={tones[item.status]}><span className="capitalize">{item.status}</span></StatusBadge>,
    createdAt: new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
  }
}

function Details({ item, close }) {
  const ref = useRef(null)
  const values = cells(item)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} className="panel m-auto w-[min(430px,92vw)] p-5 text-text-primary backdrop:bg-slate-950/45"
      aria-labelledby="dataset-title" onCancel={close}>
      <div className="flex items-center justify-between gap-4">
        <h3 id="dataset-title" className="panel-title wrap-anywhere">{item.originalName}</h3>
        <button className="icon-button" aria-label="Close details" onClick={close}><X size={18} /></button>
      </div>
      <dl className="mt-3 divide-y divide-border text-sm">
        {fields.slice(1).map(([key, label]) => (
          <div key={key} className="flex items-center justify-between gap-2 py-3">
            <dt className="muted">{label}</dt><dd>{values[key]}</dd>
          </div>
        ))}
      </dl>
    </dialog>
  )
}

function DatasetRow({ item, show }) {
  const values = cells(item)
  return (
    <tr className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-border p-4 text-sm hover:bg-background @min-[880px]:table-row">
      {fields.map(([key, label]) => (
        <td key={key} className={`min-w-0 @min-[880px]:px-3 @min-[880px]:py-3 ${key === 'originalName' ? 'col-span-2 @min-[880px]:max-w-44' : ''}`}>
          {key !== 'originalName' && <span className="mb-0.5 block text-xs text-text-secondary @min-[880px]:hidden">{label}</span>}
          {values[key]}
        </td>
      ))}
      <td className="col-span-2 @min-[880px]:text-center">
        <button className="inline-flex items-center gap-2 rounded-lg p-2 text-accent hover:bg-active"
          onClick={() => show(item)} aria-label={`View details for ${item.originalName}`} title="View details">
          <Eye size={17} /><span className="@min-[880px]:hidden">View details</span>
        </button>
      </td>
    </tr>
  )
}

export default function RecentDatasetsTable({ resource, filters, update }) {
  const [search, setSearch] = useState(filters.search)
  const [item, setItem] = useState(null)
  const { sort, order } = filters

  useEffect(() => {
    if (search.trim() === filters.search) return
    const timer = setTimeout(() => update({ search: search.trim(), page: 1 }), 300)
    return () => clearTimeout(timer)
  }, [search, filters.search, update])

  function sortBy(key) {
    update({ sort: key, order: sort === key && order === 'asc' ? 'desc' : 'asc', page: 1 })
  }

  return (
    <section className="panel @container min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <h2 className="panel-title">Recent Datasets</h2>
        <Link to="/datasets" className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline @min-[620px]:order-3">
          View All <ArrowRight size={15} />
        </Link>
        <label className="relative flex w-full items-center @min-[620px]:ml-auto @min-[620px]:w-60">
          <Search size={16} className="absolute left-3 text-text-secondary" />
          <input aria-label="Search datasets" type="search" placeholder="Search datasets" maxLength={255}
            className="w-full rounded-lg border border-border bg-surface py-2 pr-3 pl-9 text-sm"
            value={search} onChange={event => setSearch(event.target.value)} />
        </label>
        <div className="order-4 flex w-full gap-2 @min-[880px]:hidden">
          <select aria-label="Sort by" className="quiet flex-1" value={sort} onChange={e => sortBy(e.target.value)}>
            {fields.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <button className="quiet" aria-label="Reverse sort order" onClick={() => sortBy(sort)}>
            {order === 'asc' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
          </button>
        </div>
      </div>
      <SectionResult resource={resource} label="recent datasets">
        {({ items, total, page, pageSize, pages }) => (
          <>
            <table className="block w-full text-left @min-[880px]:table">
              <thead className="hidden bg-background text-xs text-text-secondary @min-[880px]:table-header-group">
                <tr>
                  {fields.map(([key, label]) => {
                    const Icon = sort !== key ? ArrowUpDown : order === 'asc' ? ArrowUp : ArrowDown
                    return (
                      <th key={key} className="px-3 py-3 font-medium" aria-sort={sort !== key ? 'none' : order === 'asc' ? 'ascending' : 'descending'}>
                        <button onClick={() => sortBy(key)} className="inline-flex items-center gap-1 hover:text-accent">
                          {label}<Icon size={13} />
                        </button>
                      </th>
                    )
                  })}
                  <th className="px-2 text-center font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="block @min-[880px]:table-row-group">
                {items.map(row => <DatasetRow key={row._id} item={row} show={setItem} />)}
              </tbody>
            </table>
            {!items.length && (
              <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm">
                <FileSpreadsheet size={26} className="text-text-secondary" />
                <p className="font-medium">{filters.search ? 'No matching datasets' : 'No uploads in this period'}</p>
                {filters.search ? <button className="text-accent" onClick={() => setSearch('')}>Clear search</button> :
                  <Link to="/upload" className="font-medium text-accent hover:underline">Upload Dataset</Link>}
              </div>
            )}
            {(total > 0 || page > 1) && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3 text-sm">
                <span className="text-text-secondary">{items.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} of {number(total)}</span>
                <div className="flex items-center gap-2">
                  <button disabled={page <= 1} className="icon-button disabled:opacity-40" aria-label="Previous page"
                    onClick={() => update({ page: page - 1 })}><ChevronLeft size={18} /></button>
                  {page} / {pages}
                  <button disabled={page >= pages} className="icon-button disabled:opacity-40" aria-label="Next page"
                    onClick={() => update({ page: page + 1 })}><ChevronRight size={18} /></button>
                </div>
              </div>
            )}
          </>
        )}
      </SectionResult>
      {item && <Details item={item} close={() => setItem(null)} />}
    </section>
  )
}
