import { ChartSpline, ScanSearch } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function ChartEmptyState() {
  return (
    <div className="relative isolate flex flex-1 flex-col items-center justify-center py-10 text-center">
      <div aria-hidden="true" className="brand-grid absolute inset-x-0 top-3 -z-10 h-36 opacity-60 dark:opacity-20" />
      <span className="mb-4 grid size-14 place-items-center rounded-2xl border border-blue-100 bg-active text-accent dark:border-blue-900">
        <ChartSpline size={28} strokeWidth={1.7} />
      </span>
      <h3 className="font-semibold">No quality scores yet</h3>
      <p className="mt-1 max-w-xs text-sm leading-6 text-text-secondary">
        Analyze a dataset to see its score here, or choose a wider date range.
      </p>
      <Link className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline" to="/analysis">
        <ScanSearch size={17} />Open Data Analysis
      </Link>
    </div>
  )
}
