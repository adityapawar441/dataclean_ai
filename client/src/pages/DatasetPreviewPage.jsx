import { useCallback, useState } from 'react'
import { ArrowLeft, FileSpreadsheet } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { SectionResult } from '../components/dashboard/DashboardSkeleton'
import DatasetSummary from '../components/dataset/DatasetSummary'
import AnalyzeButton from '../components/analysis/AnalyzeButton'
import CleanButton from '../components/cleaning/CleanButton'
import Downloads from '../components/library/Downloads'
import ColumnInformation from '../components/dataset/ColumnInformation'
import { DatasetStatus, uploadDate } from '../components/dataset/DatasetTable'
import CSVPreviewTable from '../components/dataset/CSVPreviewTable'
import { SearchField } from '../components/dataset/DatasetFilters'
import TablePagination from '../components/dataset/TablePagination'
import { useResource } from '../hooks/useDashboardSection'
import { getDatasets, pollProcessing } from '../services/datasets'

function Records({ item }) {
  const [filters, setFilters] = useState({ limit: 10, page: 1, search: '' })
  const update = useCallback(changes => setFilters(current => ({ ...current, ...changes })), [])
  const resource = useResource(getDatasets, '/' + item._id + '/preview', filters)
  return (
    <>
      <div className="flex flex-wrap justify-between gap-3">
        <SearchField label="Search all rows" update={update} />
        <select aria-label="Rows per page" className="field" value={filters.limit}
          onChange={e => update({ limit: e.target.value, page: 1 })}>
          {[10, 25, 50].map(n => <option key={n} value={n}>{n} rows per page</option>)}
        </select>
      </div>
      <SectionResult resource={resource} label="records">{data => data.rows.length ? <>
        <CSVPreviewTable names={item.columnNames} types={item.columnTypes} rows={data.rows} />
        <TablePagination data={data} update={update} noun={data.total === 1 ? 'row' : 'rows'} />
      </> : <p className="muted py-10 text-center">No matching rows.</p>}</SectionResult>
    </>
  )
}

function Explorer({ item }) {
  const [tab, setTab] = useState(0)
  if (!item.columnNames || !item.columnTypes) {
    return <p role="alert" className="panel p-5">Preview unavailable. This dataset has no CSV column metadata.</p>
  }
  const tabs = ['Data Preview', 'Column Information']
  function changeTab(event) {
    const keys = { ArrowRight: 1 - tab, ArrowLeft: 1 - tab, Home: 0, End: 1 }
    if (!Object.hasOwn(keys, event.key)) return
    event.preventDefault()
    event.currentTarget.children[keys[event.key]].focus()
    setTab(keys[event.key])
  }
  return (
    <>
      <header className="flex flex-wrap items-center gap-3">
        <FileSpreadsheet size={38} className="shrink-0 text-success" />
        <div className="min-w-0 flex-1 basis-48">
          <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{item.originalName}</h1>
          <div className="muted mt-2 flex flex-wrap items-center gap-3 text-sm">
            Uploaded {uploadDate(item)} <DatasetStatus status={item.status} />
          </div>
        </div>
        <AnalyzeButton item={item} />
        <CleanButton item={item} />
      </header>
      <DatasetSummary item={item} />
      <Downloads item={item} />
      <section className="panel p-4 sm:p-6">
        <div role="tablist" aria-label="Dataset details" onKeyDown={changeTab} className="mb-5 flex gap-5 border-b border-border">
          {tabs.map((label, i) => (
            <button key={label} role="tab" id={'tab-' + i} aria-controls={'panel-' + i} aria-selected={tab === i}
              tabIndex={tab === i ? 0 : -1} onClick={() => setTab(i)}
              className="border-b-2 border-transparent pb-3 text-sm font-semibold text-text-secondary aria-selected:border-primary aria-selected:text-accent">
              {label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id="panel-0" aria-labelledby="tab-0" hidden={tab !== 0} className="space-y-4"><Records item={item} /></div>
        <div role="tabpanel" id="panel-1" aria-labelledby="tab-1" hidden={tab !== 1} className="space-y-4">{tab === 1 && <ColumnInformation item={item} />}</div>
      </section>
    </>
  )
}

function DatasetDetails({ id }) {
  const resource = useResource(getDatasets, '/' + id, {}, 0, pollProcessing)
  return <SectionResult resource={resource} label="dataset">{item => <Explorer key={id} item={item} />}</SectionResult>
}

export default function DatasetPreviewPage() {
  const { id } = useParams()
  return (
    <div className="space-y-5">
      <Link className="inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline" to="/datasets">
        <ArrowLeft size={16} />Back to Datasets
      </Link>
      {/^[a-f0-9]{24}$/i.test(id) ? <DatasetDetails id={id} /> : <p role="alert">Invalid dataset ID.</p>}
    </div>
  )
}
