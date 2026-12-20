import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'

export function SearchField({ label, update }) {
  const [value, setValue] = useState('')
  const applied = useRef('')
  useEffect(() => {
    const search = value.trim()
    if (search === applied.current) return
    const timer = setTimeout(() => {
      applied.current = search
      update({ search, page: 1 })
    }, 300)
    return () => clearTimeout(timer)
  }, [value, update])
  return (
    <label className="field flex min-w-0 flex-1 basis-52 items-center gap-2 focus-within:border-primary">
      <Search size={17} className="text-text-secondary" />
      <input className="min-w-0 flex-1 outline-none" type="search" placeholder={label} aria-label={label}
        maxLength={255} value={value} onChange={e => setValue(e.target.value)} />
    </label>
  )
}

export default function DatasetFilters({ filters, update }) {
  return (
    <div className="flex flex-wrap gap-3">
      <SearchField label="Search by file name" update={update} />
      <select className="field" aria-label="Filter by status" value={filters.status || ''}
        onChange={e => update({ status: e.target.value, page: 1 })}>
        <option value="">All statuses</option>
        {['Uploaded', 'Analyzed', 'Cleaned', 'Processing', 'Failed'].map(s =>
          <option key={s} value={s.toLowerCase()}>{s}</option>)}
      </select>
      <select className="field" aria-label="Sort datasets" value={filters.sort + '-' + filters.order}
        onChange={e => {
          const [sort, order] = e.target.value.split('-')
          update({ sort, order, page: 1 })
        }}>
        <option value="uploadedAt-desc">Newest first</option>
        <option value="uploadedAt-asc">Oldest first</option>
        <option value="fileSize-desc">Largest first</option>
        <option value="fileSize-asc">Smallest first</option>
      </select>
    </div>
  )
}
