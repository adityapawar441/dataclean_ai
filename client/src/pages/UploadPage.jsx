import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Upload } from 'lucide-react'
import toast from 'react-hot-toast'
import { CsvError, readCsv, validateCsvFilename } from '../../../shared/csv.mjs'
import PageHeader from '../components/common/PageHeader'
import { SectionResult } from '../components/dashboard/DashboardSkeleton'
import FileDropzone from '../components/dataset/FileDropzone'
import SelectedFileCard, { UploadProgress } from '../components/dataset/SelectedFileCard'
import CSVPreviewTable from '../components/dataset/CSVPreviewTable'
import { useResource } from '../hooks/useDashboardSection'
import { getDatasets, uploadDataset } from '../services/datasets'
import { errorMessage } from '../services/auth'
import { downloadSample } from '../utils/sampleCsv'
import { number } from '../utils/dashboard'

async function* chunks(file) {
  for (let i = 0; i < file.size; i += 65536) yield await file.slice(i, i + 65536).arrayBuffer()
}

function ImportForm({ limits }) {
  const input = useRef(null)
  const active = useRef(null)
  const navigate = useNavigate()
  const [selection, setSelection] = useState(null)
  const [reading, setReading] = useState(false)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const browse = () => input.current.click()
  useEffect(() => () => active.current?.abort(), [])

  function cancel() {
    active.current?.abort()
    active.current = null
    setReading(false)
    setProgress(null)
    setError('')
  }

  async function select(files) {
    if (!files.length || active.current) return
    const file = files[0]
    setSelection(null)
    setError('')
    if (files.length !== 1) return setError('Choose one CSV file at a time.')
    try { validateCsvFilename(file.name) } catch (err) { return setError(err.message) }
    if (!file.size) return setError('The CSV file is empty.')
    if (file.size > limits.maxFileSizeMB * 1024 ** 2) return setError('Choose a CSV up to ' + limits.maxFileSizeMB + ' MB.')
    const { signal } = active.current = new AbortController()
    setReading(true)
    try {
      const metadata = await readCsv(chunks(file), limits, null, signal)
      if (!signal.aborted) setSelection({ file, metadata })
    } catch (err) {
      if (!signal.aborted) setError(err instanceof CsvError ? err.message : 'Unable to read this file. Try another CSV.')
    } finally {
      if (!signal.aborted) {
        active.current = null
        setReading(false)
      }
    }
  }

  async function upload() {
    if (active.current) return
    const { signal } = active.current = new AbortController()
    setProgress(0)
    setError('')
    try {
      const dataset = await uploadDataset(selection.file, signal, setProgress)
      if (signal.aborted) return
      toast.success('Dataset uploaded successfully')
      navigate('/datasets/' + dataset._id)
    } catch (err) {
      if (signal.aborted) return
      active.current = null
      setError(errorMessage(err))
      setProgress(null)
    }
  }

  const metadata = selection?.metadata
  return (
    <>
      <section className="panel space-y-5 p-4 sm:p-6">
        <input hidden type="file" accept=".csv" ref={input} onChange={e => {
          select(e.target.files)
          e.target.value = ''
        }} />
        {error && <p role="alert" className="text-sm font-medium text-error">{error}</p>}
        {reading ? <div className="space-y-4 py-10 text-center">
          <p role="status">Checking CSV structure…</p><button className="quiet" onClick={cancel}>Cancel</button>
        </div> : !selection ? <FileDropzone {...{ select, browse, limits }} /> : <>
          <SelectedFileCard {...selection} browse={browse} busy={progress !== null}
            remove={() => { cancel(); setSelection(null) }} />
          <h2 className="panel-title">Preview · {metadata.previewRows.length} of {number(metadata.rowCount)} records</h2>
          <CSVPreviewTable names={metadata.columnNames}
            rows={metadata.previewRows.map((cells, i) => ({ index: i + 1, cells }))} />
          {progress !== null ? <UploadProgress progress={progress} cancel={cancel} /> :
            <div className="flex flex-wrap justify-end gap-3">
              <button className="quiet" onClick={() => { cancel(); setSelection(null) }}>Cancel</button>
              <button className="action" onClick={upload}><Upload size={17} />Upload Dataset</button>
            </div>}
        </>}
      </section>
      <section className="panel flex flex-wrap items-center justify-between gap-5 p-5 sm:p-6">
        <div>
          <h2 className="panel-title">CSV guidelines</h2>
          <ul className="muted mt-2 list-disc space-y-1 pl-5 text-sm leading-6">
            <li>Use a UTF-8 CSV up to {limits.maxFileSizeMB} MB with commas, semicolons or tabs.</li>
            <li>Give each column a unique name. Include at least one data row.</li>
            <li>Keep the same field count in each row. Quote values containing the delimiter.</li>
            <li>Maximum {number(limits.maxRows)} data rows and {number(limits.maxColumns)} columns.</li>
          </ul>
        </div>
        <button className="quiet" onClick={downloadSample}><Download size={17} />Download sample CSV</button>
      </section>
    </>
  )
}

export default function UploadPage() {
  const limits = useResource(getDatasets, '/limits')
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Upload Dataset">Import your CSV file to discover, analyze and improve your data quality.</PageHeader>
      <SectionResult resource={limits} label="upload limits">{data => <ImportForm limits={data} />}</SectionResult>
    </div>
  )
}
