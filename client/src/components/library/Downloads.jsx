import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, FileChartColumn, History, LoaderCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../services/api'
import { errorMessage } from '../../services/auth'

export const fileUrl = path => api.getUri({ url: '/datasets/' + path })

export function PdfButton({ datasetId, beforeId, runId, analyze, refresh }) {
  const [busy,setBusy] = useState(false)
  async function generate() {
    setBusy(true)
    try {
      const result = await api.post('/datasets/reports', { datasetId, beforeId, runId }, { timeout:0 })
      const link = document.createElement('a')
      link.href = fileUrl('reports/' + result.data.data._id)
      link.click()
      toast.success('PDF saved in Reports')
      if (analyze) refresh()
    } catch (err) { toast.error(errorMessage(err)) }
    finally { setBusy(false) }
  }
  return <button className="quiet" disabled={busy} onClick={generate}>
    {busy ? <LoaderCircle className="motion-safe:animate-spin" size={16} /> : <FileChartColumn size={16} />}
    {busy ? 'Generating…' : beforeId ? 'Comparison PDF' : analyze ? 'Analyze and download PDF' : 'Download PDF'}
  </button>
}

export function JsonLink({ id, run }) {
  return <a className="quiet" href={fileUrl(id + '/analysis.json' + (run ? '?run=' + run : ''))}>
    <Download size={15} />Analysis JSON
  </a>
}

export default function Downloads({ item, run, history = false }) {
  const id = item._id
  const analyzed = run || item.analysisId || ['analyzed','cleaned'].includes(item.status)
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-2">
      <a className="quiet" href={fileUrl(id + '/export.csv')}><Download size={15} />Download CSV</a>
      {analyzed && <><JsonLink id={id} run={run} /><PdfButton datasetId={id} runId={run} /></>}
      {!history && <Link className="quiet" to={'/history/' + id}><History size={16} />Version history</Link>}
    </div>
    <p className="muted text-xs leading-5">CSV downloads prefix formula-like values with an apostrophe for spreadsheet safety.</p>
  </div>
}
