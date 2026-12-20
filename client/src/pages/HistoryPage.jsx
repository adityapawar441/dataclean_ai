import { lazy, Suspense, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, History, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import PageHeader from '../components/common/PageHeader'
import ConfirmDialog from '../components/common/ConfirmDialog'
import { DashboardSkeleton, SectionResult } from '../components/dashboard/DashboardSkeleton'
import TablePagination from '../components/dataset/TablePagination'
import QualityBadge from '../components/dataset/QualityBadge'
import Downloads, { JsonLink, PdfButton } from '../components/library/Downloads'
import { labels } from '../components/cleaning/Options'
import { useResource } from '../hooks/useDashboardSection'
import { getDatasets } from '../services/datasets'
import api from '../services/api'
import { errorMessage } from '../services/auth'
import { number, score } from '../utils/dashboard'

const Comparison = lazy(() => import('../components/library/Comparison'))
const date = value => new Date(value).toLocaleString()

function ComparePicker({ versions, id }) {
  const [params, setParams] = useSearchParams()
  const known = value => versions.some(v => v._id === value)
  const before = known(params.get('before')) ? params.get('before') : id
  const after = known(params.get('after')) && params.get('after') !== before ? params.get('after') : ''
  if (versions.length < 2) return <p className="muted text-sm">Save a cleaned version or restore a copy to compare changes.</p>
  return <>
    <div className="grid gap-3 sm:grid-cols-2">
      {['Before','After'].map((label,i) => <label key={label} className="min-w-0 text-sm font-medium">{label}
        <select aria-label={label} className="field mt-1 w-full" value={i ? after : before} onChange={e => {
          if (i) setParams({before,after:e.target.value})
          else setParams({before:e.target.value,after:after === e.target.value ? '' : after})
        }}>
          {!!i && <option value="">Choose another version</option>}
          {versions.map(v => <option key={v._id} value={v._id} disabled={i === 1 && v._id === before}>
            {v.originalName} · {date(v.createdAt)}
          </option>)}
        </select>
      </label>)}
    </div>
    {after && <Suspense fallback={<DashboardSkeleton label="comparison" />}>
      <Comparison key={before+after} before={before} after={after} />
    </Suspense>}
  </>
}

export default function HistoryPage() {
  const { id } = useParams()
  const [page,setPage] = useState(1)
  const [action,setAction] = useState(null)
  const [busy,setBusy] = useState(false)
  const navigate = useNavigate()
  const resource = useResource(getDatasets,'/'+encodeURIComponent(id)+'/history',{ page })
  async function confirm() {
    setBusy(true)
    try {
      if (action === 'restore') {
        const { data } = await api.post('/datasets/'+id+'/restore',{}, {timeout:0})
        toast.success('Restored as a separate version')
        navigate('/datasets/'+data.data._id)
      } else {
        await api.delete('/datasets/'+id+'/history/'+action)
        toast.success('Analysis run deleted')
        if (resource.data.runs.items.length === 1 && page > 1) setPage(page-1)
        else resource.retry()
      }
    } catch (err) { toast.error(errorMessage(err)) }
    finally { setAction(null); setBusy(false) }
  }
  return <div className="space-y-5">
    <Link className="inline-flex items-center gap-2 text-sm font-semibold text-accent" to="/history"><ArrowLeft size={16} />Activity History</Link>
    <SectionResult resource={resource} label="version history">{({name,current,operations,versions,runs}) => <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title={name}>Version history and saved results</PageHeader>
        <div className="flex flex-wrap gap-2">
          <Link className="quiet" to={'/datasets/'+id}>View dataset</Link>
          <button className="action" onClick={() => setAction('restore')}><History size={16} />Restore as copy</button>
        </div>
      </div>
      <Downloads item={{ _id:id, analysisId:current }} history />
      <section className="panel space-y-4 p-4 sm:p-6">
        <h2 className="panel-title">Compare versions</h2>
        <ComparePicker id={id} versions={versions} />
      </section>
      <section className="panel space-y-4 p-4 sm:p-6">
        <h2 className="panel-title">Cleaning operations</h2>
        {operations.length ? <ol className="max-h-72 divide-y divide-border overflow-auto text-sm">{operations.map((op,i) =>
          <li key={i} className="flex flex-wrap justify-between gap-2 py-3">
            <span>{i+1}. {labels[op.type] || op.type} {op.method} · {number(op.changed)} changed</span>
            <span className="muted">{op.qualityScore != null && score(op.qualityScore) + ' · '}{op.at && date(op.at)}</span>
          </li>)}</ol> : <p className="muted text-sm">No cleaning steps recorded for this version.</p>}
      </section>
      <section className="panel space-y-4 p-4 sm:p-6">
        <h2 className="panel-title">Analysis runs</h2>
        {runs.items.length ? <>
          {runs.items.map(run => <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4 text-sm" key={run._id}>
            <details className="mr-auto min-w-0 flex-1 basis-56">
              <summary className="cursor-pointer font-medium">{date(run.updatedAt)} {current === run._id && '· Current'}</summary>
              <p className="muted mt-2">{number(run.errorCount)} errors · {number(run.warnings)} warnings</p>
              {Object.entries(run.breakdown || {}).map(([key,m]) => <p className="muted capitalize" key={key}>{key} · {score(m?.score)}</p>)}
            </details>
            <QualityBadge value={run.qualityScore} />
            <JsonLink id={id} run={run._id} /><PdfButton datasetId={id} runId={run._id} />
            {current !== run._id && <button aria-label="Delete analysis run" className="icon-button" onClick={() => setAction(run._id)}><Trash2 size={16} className="text-error" /></button>}
          </div>)}
          {runs.pages > 1 && <TablePagination data={runs} noun="runs" update={({page}) => setPage(page)} />}
        </> : <Link to={'/analysis/'+id} className="text-sm text-accent">Analyze this dataset</Link>}
      </section>
      {action && <ConfirmDialog destructive={action !== 'restore'} title={action === 'restore' ? 'Restore this version?' : 'Delete this analysis run?'}
        confirm={action === 'restore' ? 'Restore as copy' : 'Delete run'} busy={busy} onClose={() => setAction(null)} onConfirm={confirm}>
        {action === 'restore' ? 'Create a separate copy and analyze it. All existing files and drafts stay unchanged.' :
          'This permanently removes the archived run and its findings. Saved PDFs stay available.'}
      </ConfirmDialog>}
    </>}</SectionResult>
  </div>
}
