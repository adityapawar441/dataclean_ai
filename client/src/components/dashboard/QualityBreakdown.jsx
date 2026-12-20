import { bands, number, share, score } from '../../utils/dashboard'

export default function QualityBreakdown({ data }) {
  const scored = Object.values(data.breakdown).reduce((sum, count) => sum + count, 0)
  return (
    <>
      <p className="mt-1 text-sm text-text-secondary">
        {number(data.analyzed)} {data.analyzed === 1 ? 'dataset' : 'datasets'} analyzed
        {scored < data.analyzed && ` · ${number(scored)} scored`}
      </p>
      <ul className="mt-5 space-y-3.5">
        {bands.map(({ key, label, range, color }) => {
          const count = data.breakdown[key]
          const percent = share(count, scored)
          return (
            <li key={key}>
              <div className="mb-1.5 flex items-center gap-2 text-sm">
                <span className="size-2 rounded-full" style={{ background: color }} />
                <span className="font-medium">{label}</span>
                <span className="text-xs text-text-secondary">{range}</span>
                <span className="ml-auto font-medium tabular-nums">{number(count)}</span>
                <span className="w-14 text-right text-xs text-text-secondary">{scored ? score(percent) : '0%'}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                <div className="h-full rounded-full" style={{ width: percent + '%', background: color }} />
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
