import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, FileChartColumn, FileSpreadsheet, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import PageHeader from '../components/common/PageHeader'
import ConfirmDialog from '../components/common/ConfirmDialog'
import { SectionResult } from '../components/dashboard/DashboardSkeleton'
import TablePagination from '../components/dataset/TablePagination'
import DeleteDatasetModal from '../components/dataset/DeleteDatasetModal'
import QualityBadge from '../components/dataset/QualityBadge'
import { SearchField } from '../components/dataset/DatasetFilters'
import { fileUrl, PdfButton } from '../components/library/Downloads'
import { useResource } from '../hooks/useDashboardSection'
import { getDatasets } from '../services/datasets'
import api from '../services/api'
import { errorMessage } from '../services/auth'
import { fileSize, number } from '../utils/dashboard'

const versions = { original:'Original', cleaned:'Cleaned', restored:'Restored' }
const types = { comparison:'Comparison', analysis:'Analysis' }

export default function LibraryPage({ reports = false }) {
  const [filters,setFilters] = useState({ search:'', page:1, sort:'date', order:'desc' })
  const [selected,setSelected] = useState(null)
  const [busy,setBusy] = useState(false)
  const update = useCallback(values => setFilters(old => {
    const next = { ...old, ...values }
    if (!next.kind) delete next.kind
    return next
  }), [])
  const resource = useResource(getDatasets, reports ? '/reports' : '/history', filters)
  const kinds = reports ? types : versions

  function deleted() {
    setSelected(null)
    if (filters.page > 1 && resource.data?.items.length === 1) update({ page: filters.page - 1 })
    else resource.retry()
  }
  async function deletePdf() {
    setBusy(true)
    try {
      await api.delete('/datasets/reports/' + selected._id)
      toast.success('Report deleted')
      deleted()
    } catch (err) { toast.error(errorMessage(err)); setSelected(null) }
    finally { setBusy(false) }
  }
  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <PageHeader title={reports ? 'Reports' : 'Activity History'}>
        {reports ? 'Open and download saved quality and comparison reports.' :
          'Review versions, analysis runs and cleaning steps. Select a version to compare or restore.'}
      </PageHeader>
      <Link className="action" to={reports ? '/history' : '/reports'}><FileChartColumn size={17} />
        {reports ? 'Choose version for PDF' : 'Saved reports'}
      </Link>
    </div>
    <section className="panel space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap gap-2">
        <SearchField label="Search by dataset name" update={update} />
        <select className="field" aria-label="Filter by kind" value={filters.kind || ''}
          onChange={e => update({kind:e.target.value,page:1})}>
          <option value="">{reports ? 'All reports' : 'All versions'}</option>
          {Object.entries(kinds).map(([key,name]) => <option key={key} value={key}>{name}</option>)}
        </select>
        <select className="field" aria-label="Sort" value={filters.sort + '-' + filters.order} onChange={e => {
          const [sort,order] = e.target.value.split('-')
          update({sort,order,page:1})
        }}>
          <option value="date-desc">Newest first</option><option value="date-asc">Oldest first</option>
          <option value="name-asc">Name A–Z</option><option value="name-desc">Name Z–A</option>
          <option value="score-desc">Highest quality</option><option value="score-asc">Lowest quality</option>
        </select>
      </div>
      <SectionResult resource={resource} label={reports ? 'reports' : 'version history'}>{data => data.items.length ? <>
        <ul className="divide-y divide-border border-y border-border">{data.items.map(item => {
          const name = reports ? item.name : item.originalName
          const Icon = reports ? FileChartColumn : FileSpreadsheet
          const kind = reports ? types[item.kind] : item.restoredFrom ? 'Restored' : item.sourceId ? 'Cleaned' : 'Original'
          const url = fileUrl('reports/' + item._id)
          return <li key={item._id} className="flex flex-wrap items-center gap-4 py-5">
            <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
              <span className="rounded-lg bg-active p-2.5 text-accent"><Icon size={20} /></span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold wrap-anywhere" title={name}>{name}</h2>
                <p className="muted mt-1 text-xs leading-5">{kind} · {reports ? fileSize(item.size) : number(item.rowCount) + ' rows'} · {new Date(item.createdAt).toLocaleString()}</p>
              </div>
            </div>
            <QualityBadge value={item.qualityScore} />
            <div className="flex flex-wrap items-center gap-2">
              {reports ? <>
                <a className="quiet" target="_blank" rel="noreferrer" href={url+'?view=1'}>View PDF</a>
                <a className="quiet" href={url}><Download size={16} />Download</a>
              </> : <>
                <Link className="quiet" to={'/history/'+item._id}>View history</Link>
                <PdfButton datasetId={item._id} analyze={!item.analysisId} refresh={resource.retry} />
              </>}
              <button className="icon-button" aria-label={'Delete '+name} onClick={() => setSelected(item)}>
                <Trash2 size={17} className="text-error" />
              </button>
            </div>
          </li>
        })}</ul>
        <TablePagination data={data} update={update} noun={reports ? 'reports' : 'versions'} />
      </> : <p className="muted py-12 text-center">{filters.search || filters.kind ? 'No matches. Try another name or filter.' :
        reports ? 'Generate a PDF from a dataset or comparison to see it here.' : 'Upload a CSV to start your history.'}</p>}</SectionResult>
    </section>
    {selected && (reports ? <ConfirmDialog title="Delete report?" busy={busy} confirm="Delete PDF" onClose={() => setSelected(null)} onConfirm={deletePdf}>
      Permanently delete the saved PDF for {selected.name}? Dataset versions will remain available.
    </ConfirmDialog> : <DeleteDatasetModal item={selected} close={() => setSelected(null)} deleted={deleted} />)}
  </div>
}
