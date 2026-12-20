import { useState } from 'react'
import { CloudUpload, FolderOpen } from 'lucide-react'

export default function FileDropzone({ select, browse, limits }) {
  const [dragging, setDragging] = useState(false)
  return (
    <div
      onDragOver={e => { e.preventDefault(); setDragging(true) }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false) }}
      onDrop={e => { e.preventDefault(); setDragging(false); select(e.dataTransfer.files) }}
      className={`relative flex flex-col items-center rounded-xl border-2 border-dashed px-4 py-10 text-center
        transition-colors sm:py-14 ${dragging ? 'border-primary bg-blue-100 dark:bg-blue-900' :
          'border-blue-300 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-500/5'}`}>
      <div className="mb-5 grid size-[72px] place-items-center rounded-2xl border border-blue-100 bg-surface
        text-accent shadow-xs dark:border-blue-800">
        <CloudUpload size={36} strokeWidth={1.65} aria-hidden="true" />
      </div>
      <h2 className="text-xl font-semibold tracking-tight">{dragging ? 'Drop your CSV here' : 'Drag and drop your CSV file here'}</h2>
      <p className="mt-2 text-sm text-text-secondary">or choose a file from your computer</p>
      <button className="action mt-5 px-5" onClick={browse}><FolderOpen size={18} />Browse Files</button>
      <p className="mt-5 text-sm text-text-secondary">CSV only · Maximum {limits.maxFileSizeMB} MB</p>
    </div>
  )
}
