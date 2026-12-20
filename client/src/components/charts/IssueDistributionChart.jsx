import { lazy, Suspense } from 'react'
import { number, score, share } from '../../utils/dashboard'

const IssueDonut = lazy(() => import('./IssueDonut'))
const categories = [
  ['missingValues', 'Missing values', '#f59e0b'],
  ['duplicateRows', 'Duplicate rows', '#ef4444'],
  ['invalidFormats', 'Invalid formats', '#8b5cf6'],
  ['typeMismatches', 'Data type mismatches', '#2563eb'],
  ['inconsistencies', 'Inconsistent text', '#0d9488'],
  ['outliers', 'Outliers', '#db2777'],
  ['constantColumns', 'Constant columns', '#64748b'],
]

export default function IssueDistributionChart({ data }) {
  const { counts, total, summaries } = data
  const entries = categories.filter(([key]) => counts[key] != null).map(([key, name, fill]) => ({ name, fill, value: counts[key] }))
  return (
    <div>
      <div className="relative mx-auto my-3 grid size-40 place-items-center">
        {total ? (
          <Suspense fallback={<div className="size-36 rounded-full border-[18px] border-border" />}>
            <IssueDonut entries={entries} total={total} />
          </Suspense>
        ) : <div className="size-36 rounded-full border-[18px] border-slate-100 dark:border-slate-700" />}
        <div className="pointer-events-none absolute max-w-24 text-center">
          <p className={`font-semibold tracking-tight ${total > 99999 ? 'text-sm' : 'text-2xl'}`}>{number(total)}</p>
          <p className="text-xs text-text-secondary">Total issues</p>
        </div>
      </div>
      {!total && <p className="mb-3 text-center text-xs text-text-secondary">
        {summaries ? 'No issues reported in this period' : 'No issue summaries for this period'}
      </p>}
      <ul className="space-y-2.5 text-[13px]">
        {entries.map(({ name, fill, value }) => (
          <li key={name} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: fill }} />
            <span className="muted">{name}</span>
            <span className="ml-auto font-semibold tabular-nums">{number(value)}</span>
            <span className="w-14 text-right text-text-secondary">{score(share(value, total))}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
