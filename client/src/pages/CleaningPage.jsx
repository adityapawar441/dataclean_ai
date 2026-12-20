import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeftRight, ArrowRight, Redo2, RotateCcw, Save, Undo2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { getDatasets, updateCleaning } from '../services/datasets'
import { useResource } from '../hooks/useDashboardSection'
import { errorMessage } from '../services/auth'
import { number, score } from '../utils/dashboard'
import { SectionResult } from '../components/dashboard/DashboardSkeleton'
import ConfirmDialog from '../components/common/ConfirmDialog'
import PageHeader from '../components/common/PageHeader'
import { Sheet, Suggestions } from '../components/cleaning/Sheet'
import { Options, labels } from '../components/cleaning/Options'
import { fileUrl } from '../components/library/Downloads'

function Comparison({ before, after }) {
  const delta = after.qualityScore == null || before.qualityScore == null ? null : after.qualityScore - before.qualityScore
  return <dl aria-label="Original and working copy" className="metric-grid">
    {['qualityScore', 'findings', 'rows', 'columns'].map((key, i) => {
      const format = i ? number : score
      return <div className="panel p-3 sm:p-4" key={key}>
        <dt className="muted text-sm font-medium">{['Quality score', 'Findings', 'Rows', 'Columns'][i]}</dt>
        <dd className="mt-1 flex flex-wrap items-center gap-2 tabular-nums">
          <span className="muted text-sm"><span className="sr-only">Original </span>{format(before[key])}</span>
          <ArrowRight className="muted" size={14} />
          <strong className="text-lg"><span className="sr-only">Draft </span>{format(after[key])}</strong>
        </dd>
        {!i && delta !== null && <dd className="text-xs font-semibold text-accent">{delta > 0 && '+'}{Number(delta.toFixed(2))} points</dd>}
      </div>
    })}
  </dl>
}

function Editor({ id, initial, reload }) {
  const [data, setData] = useState(initial)
  const [checked, setChecked] = useState([])
  const [selected, setSelected] = useState([1])
  const [tool, setTool] = useState('trim')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState(null)
  const options = useRef(null)
  const { cursor, history, revision, savedId } = data
  const notification = { id: 'cleaning-' + id }

  async function run(action, operation, page = data.page, limit = data.limit) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const next = action === 'preview' ?
        await getDatasets('/' + id + '/cleaning/preview', new URLSearchParams({ page, limit })) :
        await updateCleaning(id, action, revision, operation, { page, limit })
      if (action === 'save') {
        setData({ ...data, savedId: next._id })
        toast.success('Saved ' + next.originalName, notification)
        return
      }
      setData(next)
      setChecked([])
      if (next.columns.length !== data.columns.length || action === 'reset') setSelected([1])
      setDialog(null)
      if (action === 'preview' && next.revision !== revision) {
        setSelected([])
        setError('The draft changed in another tab. Review the latest rows and select your changes again.')
        return
      }
      if (action !== 'preview') toast.success(action === 'reset' ? 'Draft reset' : 'Draft updated', notification)
      return next
    } catch (err) {
      const message = errorMessage(err)
      setError(message)
      toast.error(message, notification)
      if (err.response?.status === 409 || operation?.type !== 'edit') setDialog(null)
    } finally {
      setBusy(false)
    }
  }

  function edit(row, i, issues) {
    setError('')
    setDialog({ title: 'Edit ' + data.columns[i].name + ' · Row ' + row.index, action: 'apply',
      original: row.originals[i + 1] ?? row.cells[i],
      op: { type: 'edit', row: row.index, column: i + 1, value: row.cells[i] }, message: issues.join(', ') })
  }
  function apply(op, target) {
    setError('')
    const removing = op.type === 'outliers' && op.mode === 'remove'
    const title = removing ? 'Remove rows containing outliers' : labels[op.type]
    const scope = removing ? 'Remove entire rows with outliers in ' : 'Apply to '
    setDialog({ title: title + '?', action: 'apply', op,
      message: scope + target + ' in this draft. The original stays unchanged.' })
  }
  async function choose(nextTool, row, column, issue) {
    if (column) setSelected([column])
    if (nextTool) {
      setTool(nextTool)
      options.current.scrollIntoView({ block: 'center' })
    } else if (row) {
      const page = Math.ceil(row / data.limit)
      const current = page === data.page ? data : await run('preview', null, page)
      const record = current?.rows.find(r => r.index === row)
      if (record) edit(record, column - 1, [issue])
    } else {
      setTool('removeColumns')
      options.current.scrollIntoView({ block: 'center' })
    }
  }

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <PageHeader title={data.name}>Cleaning draft · Revision {revision} · Original → working copy</PageHeader>
      <Link className="quiet" to="/cleaning"><ArrowLeftRight size={16} />Switch dataset</Link>
    </div>
    <Comparison before={data.before} after={data.after} />
    <fieldset disabled={busy} aria-busy={busy} className="min-w-0 space-y-4">
      <div className="panel flex flex-wrap items-center gap-2 p-3 [&_button:disabled]:opacity-50">
        <button className="quiet" disabled={!cursor} onClick={() => run('undo')}><Undo2 size={16} />Undo</button>
        <button className="quiet" disabled={cursor === history.length} onClick={() => run('redo')}><Redo2 size={16} />Redo</button>
        <button className="quiet" disabled={!history.length} onClick={() => setDialog({ title:'Reset draft?', action:'reset',
          message:'Discard all draft changes and undo history. Saved datasets will remain available.' })}><RotateCcw size={16} />Reset</button>
        <span role="status" className="muted mr-auto text-sm">{busy ? 'Processing…' : checked.length ? checked.length + ' rows selected' : cursor + ' applied'}</span>
        {savedId ? <>
          <a className="quiet" href={fileUrl(savedId + '/export.csv')}>Cleaned CSV</a>
          <Link className="quiet" to={'/history/' + id + '?after=' + savedId}>Compare versions</Link>
          <Link className="action" to={'/analysis/' + savedId}>View saved version <ArrowRight size={16} /></Link>
        </> :
          <button className="action" disabled={!cursor} onClick={() => run('save')}><Save size={16} />Save cleaned version</button>}
      </div>
      {error && <div role="alert" className="panel p-3 text-sm text-error">{error} <button onClick={reload} className="underline">Reload draft</button></div>}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          <Sheet {...{ data, edit, selected, setSelected, checked, setChecked }} paginate={(p, n) => run('preview', null, p, n)} />
          <details className="panel p-4 text-sm">
            <summary className="cursor-pointer font-semibold">Operation history ({history.length})</summary>
            {!history.length && <p className="muted mt-2">No changes yet.</p>}
            <ol className="mt-2 max-h-52 overflow-auto">{history.map(({ type, changed }, i) =>
              <li key={i} className="border-t border-border py-2">{i + 1}. {labels[type]} {history[i].method} · {number(changed)} changed {i >= cursor && '(undone)'}</li>)}</ol>
          </details>
        </div>
        <aside ref={options} className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Options key={tool} {...{ selected, setSelected, tool, setTool, checked, apply }} columns={data.columns} />
          <Suggestions data={data} choose={choose} />
        </aside>
      </div>
    </fieldset>
    {dialog && <ConfirmDialog title={dialog.title} busy={busy} confirm={dialog.action === 'reset' ? 'Reset draft' : 'Apply'}
      destructive={dialog.action === 'reset' || ['deduplicate','removeRows','removeColumns'].includes(dialog.op?.type) || dialog.op?.mode === 'remove'}
      onClose={() => setDialog(null)} onConfirm={() => run(dialog.action, dialog.op)}>
      {dialog.message}
      {dialog.action === 'apply' && cursor < history.length && <span className="mt-2 block font-semibold">Applying this change clears the redo history.</span>}
      {dialog.original != null && <span className="mt-2 block max-h-24 overflow-auto whitespace-pre-wrap wrap-anywhere">Original · {dialog.original || 'Empty'}</span>}
      {dialog.op?.type === 'edit' && <textarea className="field mt-3 block w-full" rows={4} aria-label="Cell value" autoFocus
        value={dialog.op.value} onChange={e => setDialog({ ...dialog, op: { ...dialog.op, value: e.target.value } })} />}
      {dialog.op?.type === 'edit' && error && <span className="mt-2 block text-error">{error}</span>}
    </ConfirmDialog>}
  </div>
}

function Draft({ id }) {
  const resource = useResource(getDatasets, '/' + id + '/cleaning/preview')
  return <SectionResult resource={resource} label="cleaning draft">
    {data => <Editor initial={data} id={id} reload={resource.retry} />}
  </SectionResult>
}

export default function CleaningPage() {
  const { datasetId } = useParams()
  return /^[a-f0-9]{24}$/i.test(datasetId) ? <Draft key={datasetId} id={datasetId} /> : <p role="alert">Invalid dataset ID.</p>
}
