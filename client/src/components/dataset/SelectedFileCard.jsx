import { ArrowLeftRight, FileSpreadsheet, X } from 'lucide-react'
import { fileSize, number } from '../../utils/dashboard'

export const delimiterName = { ',': 'Comma', ';': 'Semicolon', '\t': 'Tab' }

export function UploadProgress({ progress, cancel }) {
  return (
    <div className="mt-5 space-y-2">
      <div role="status" className="flex flex-wrap justify-between gap-2 text-sm font-medium">
        <span>{progress === 100 ? 'Validating on server…' : 'Uploading CSV…'}</span><span>{progress}%</span>
      </div>
      <progress aria-label="Upload progress" value={progress} max="100" className="h-2 w-full accent-primary" />
      <button className="quiet" onClick={cancel}>Cancel upload</button>
    </div>
  )
}

export default function SelectedFileCard({ file, metadata, remove, browse, busy }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-4">
      <FileSpreadsheet size={28} className="shrink-0 text-success" />
      <div className="min-w-0 flex-1 basis-48">
        <h2 className="font-semibold wrap-anywhere">{file.name}</h2>
        <p className="mt-1 text-sm text-text-secondary">
          {fileSize(file.size)} · {number(metadata.rowCount)} rows · {metadata.columnCount} columns · {delimiterName[metadata.delimiter]} delimiter
        </p>
      </div>
      {!busy && <div className="flex items-center gap-2">
        <button className="quiet" onClick={browse}><ArrowLeftRight size={16} />Replace file</button>
        <button className="icon-button" onClick={remove} title="Remove file" aria-label="Remove file"><X size={19} /></button>
      </div>}
    </div>
  )
}
