import { Database, Table2, ShieldCheck, TriangleAlert } from 'lucide-react'
import { number, score } from '../../utils/dashboard'

const metrics = [
  ['totalDatasets', 'Total Datasets', Database, 'bg-active text-accent', 'Uploads and saved versions'],
  ['totalRecords', 'Total Records', Table2, 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300', 'Rows across datasets'],
  ['averageQualityScore', 'Average Quality Score', ShieldCheck, 'bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-300', 'Datasets with scores'],
  ['totalIssues', 'Data Issues Detected', TriangleAlert, 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300', 'Across analyzed datasets'],
]

function StatCard({ metric, data }) {
  const [key, title, Icon, color, hint] = metric
  const quality = key === 'averageQualityScore'
  const value = data[key]
  const previous = data.previous
  const base = key === 'totalIssues' ? 'summaries' : 'totalDatasets'
  const comparable = quality ? value != null && previous?.[key] != null : data[base] > 0 && previous?.[base] > 0
  return (
    <article className="panel @container min-w-0 p-4 transition-shadow duration-200 hover:shadow-md sm:p-5">
      <div className="flex flex-col items-start gap-2.5 @min-[175px]:flex-row @min-[175px]:items-center">
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${color}`}><Icon size={20} /></span>
        <h2 className="min-w-0 text-sm leading-5 font-medium @max-[175px]:min-h-10">{title}</h2>
      </div>
      <p className="my-2 text-[28px] font-semibold tracking-tight wrap-anywhere tabular-nums">
        {quality ? score(value) : number(value)}
      </p>
      <p className="text-xs leading-5 text-text-secondary">
        {comparable ? `Previous period: ${quality ? score(previous[key]) : number(previous[key])}` :
          quality && value == null ? 'No scores in this period' : hint}
      </p>
    </article>
  )
}

export default function Metrics({ data }) {
  return <div className="metric-grid">{metrics.map(metric => <StatCard key={metric[0]} metric={metric} data={data} />)}</div>
}
