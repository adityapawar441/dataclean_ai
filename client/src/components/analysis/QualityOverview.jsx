import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Bar, BarChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import IssueDistributionChart from '../charts/IssueDistributionChart'
import TablePagination from '../dataset/TablePagination'
import { bands, number, score } from '../../utils/dashboard'

const band = value => value == null ? null : bands.find(b => value >= b.min)
const metrics = {
  completeness: ['Completeness', 'missing cells', 30],
  uniqueness: ['Uniqueness', 'duplicate rows', 25],
  validity: ['Validity', 'invalid cells', 25],
  consistency: ['Consistency', 'inconsistent cells', 20],
}

function ScorePanel({ report }) {
  const { qualityScore: value, grade, breakdown } = report
  const color = band(value)
  const ring = [{ value: value ?? 0, fill: color?.color }, { value: 100 - (value ?? 0), fill: 'var(--color-border)' }]
  return <>
    <div className="grid items-center gap-5 md:grid-cols-[190px_1fr]">
      <div className="relative mx-auto grid size-44 place-items-center">
        <PieChart width={176} height={176} aria-hidden="true">
          <Pie data={ring} dataKey="value" startAngle={90} endAngle={-270} innerRadius={69} outerRadius={82}
            stroke="none" animationDuration={750} isAnimationActive={!window.matchMedia('(prefers-reduced-motion: reduce)').matches} />
        </PieChart>
        <div className="pointer-events-none absolute text-center">
          <p className="muted text-xs">Quality score</p>
          <p className="my-1 text-3xl font-bold tracking-tight">{value ?? 'N/A'}</p>
          <span className={'rounded-full px-2.5 py-1 text-xs font-semibold ' + (color?.badge || 'muted')}>{grade || 'Unavailable'}</span>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {Object.entries(metrics).map(([key, [title, label, weight]]) => {
          const metric = breakdown?.[key]
          return <div className="rounded-xl border border-border p-4" key={key}>
            <div className="flex justify-between gap-1 text-sm font-semibold"><span>{title}</span>{score(metric?.score)}</div>
            <div className="my-3 h-2 rounded-full bg-border" aria-hidden="true">
              <div className="h-full rounded-full" style={{ width: (metric?.score ?? 0) + '%', background: band(metric?.score)?.color }} />
            </div>
            <p className="muted text-xs">{metric ? number(metric.affected) + ' of ' + number(metric.total) + ' ' + label : 'No eligible observations'} · {weight}% weight</p>
          </div>
        })}
      </div>
    </div>
    <details className="rounded-lg bg-background px-4 py-3 text-sm">
      <summary className="cursor-pointer font-medium text-accent">How the score is calculated</summary>
      <p className="muted mt-2 leading-6">Each metric starts at 100% and loses the share of affected observations.
        We check all cells for completeness, full rows for exact duplicates, populated cells with a format or type rule for validity,
        and all populated cells for spacing and case. Multiple flags on one cell count once per metric.</p>
      <p className="muted mt-2 leading-6">The score is the weighted mean of available metrics. Column scores omit row uniqueness.
        Outliers and constant columns are advisory. Grades start at 90 for Excellent, 75 for Good and 50 for Fair. Lower scores are Poor.
        {report.calculationVersion && ' Calculation version ' + report.calculationVersion + '.'}</p>
    </details>
  </>
}

function ColumnBars({ data, missing = false }) {
  const key = missing ? 'missingCount' : 'qualityScore'
  const title = missing ? 'Missing values' : 'Column quality'
  const tick = { fill: 'var(--color-text-secondary)', fontSize: 12 }
  return <section className="min-w-0 rounded-xl border border-border p-4">
    <h3 className="font-semibold">{title}</h3>
    {!data.some(d => missing ? d[key] > 0 : d[key] != null) ?
      <p className="muted py-8 text-sm">{missing ? 'No missing values in these columns.' : 'No column scores available.'}</p> :
      <div className="mt-4" style={{ height: data.length * 38 + 38 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart layout="vertical" data={data} margin={{ right: 12 }}>
            <XAxis type="number" domain={[0, missing ? 'auto' : 100]} tick={tick} allowDecimals={false} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="name" width={82} tick={tick} interval={0} axisLine={false} tickLine={false}
              tickFormatter={name => name.length > 10 ? name.slice(0, 9).trimEnd() + '…' : name} />
            <Tooltip cursor={{ fill: 'var(--color-active)' }} contentStyle={{ background: 'var(--color-surface)', borderColor: 'var(--color-border)', borderRadius: 10, maxWidth: 175, overflowWrap: 'anywhere' }}
              itemStyle={{ color: 'var(--color-text-primary)' }} formatter={v => missing ? number(v) : score(v)} />
            <Bar dataKey={key} name={title} barSize={15} radius={[0, 5, 5, 0]} fill={missing ? '#d97706' : '#3b82f6'} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>}
  </section>
}

function Columns({ dataset, scores }) {
  const [page, setPage] = useState(1)
  if (!scores?.length) return <p className="muted">Column scores unavailable. Reanalyze to refresh them.</p>
  const limit = 8
  const all = scores.map((item, i) => ({ ...item, name: dataset.columnNames[i] }))
  const data = all.slice((page - 1) * limit, page * limit)
  return <>
    <h3 className="panel-title">Column quality heatmap</h3>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {data.map(item => <div key={item.name} tabIndex={0}
        title={item.name + ' · ' + item.grade + ' · ' + number(item.missingCount) + ' missing'}
        className={'rounded-lg p-3 text-sm ' + (band(item.qualityScore)?.badge || 'muted bg-background')}>
        <p className="truncate font-semibold">{item.name}</p>
        <p className="mt-1">{score(item.qualityScore)} · {item.grade || 'N/A'}</p>
        <span className="sr-only">{number(item.missingCount)} missing</span>
      </div>)}
    </div>
    <div className="grid gap-4 xl:grid-cols-2"><ColumnBars data={data} /><ColumnBars data={data} missing /></div>
    {all.length > limit && <TablePagination noun="columns" data={{ page, limit, total: all.length, pages: Math.ceil(all.length / limit) }}
      update={({ page }) => setPage(page)} />}
  </>
}

const actions = [
  ['missingValues', 'Check missing cells against the source', 'missing'],
  ['duplicateRows', 'Compare repeated records with their originals', 'duplicate'],
  ['invalidFormats', 'Verify flagged formats against the column rules', 'invalidFormats'],
  ['typeMismatches', 'Check values against the inferred type', 'mismatch'],
  ['inconsistencies', 'Review spacing and capitalization', 'inconsistencies'],
  ['outliers', 'Verify extreme values against the source', 'outlier'],
  ['constantColumns', 'Confirm whether these columns should vary', 'constant'],
]

export default function QualityOverview({ report, dataset, review }) {
  const { errorCount, warnings, issueSummary: counts } = report
  const total = errorCount + warnings
  const priorities = actions.map(([key, text, type], i) => ({ text, type, count: counts[key], warning: i >= 4 }))
    .filter(a => a.count).sort((a, b) => a.warning - b.warning || b.count - a.count)
  return <div className="space-y-5">
    <ScorePanel report={report} />
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-xl border border-border p-4">
        <h3 className="panel-title">Issue distribution</h3>
        <IssueDistributionChart data={{ counts, total, summaries: 1 }} />
      </section>
      <section className="rounded-xl border border-border p-4">
        <h3 className="panel-title">Severity breakdown</h3>
        <div className="my-3 flex h-3 overflow-hidden rounded-full bg-border" aria-hidden="true">
          <div className="bg-red-500" style={{ width: (total ? errorCount / total * 100 : 0) + '%' }} />
          <div className="bg-amber-500" style={{ width: (total ? warnings / total * 100 : 0) + '%' }} />
        </div>
        <p className="muted flex flex-wrap justify-between gap-2 text-sm"><span>{number(errorCount)} errors</span><span>{number(warnings)} warnings</span></p>
        <h3 className="panel-title mt-6">Recommended next steps</h3>
        <p className="muted my-2 text-sm">{total ? number(total) + ' findings across ' + number(dataset.rowCount) + ' rows. Errors first, then warnings.' : 'No issues detected.'}</p>
        {priorities.map(({ text, count, type }) => <button key={text} onClick={() => review(type)}
          className="flex w-full items-center gap-2 border-t border-border py-3 text-left text-sm hover:text-accent">
          <span className="flex-1">{text}</span><strong>{number(count)}</strong><ArrowRight size={15} />
        </button>)}
        <Link className="mt-4 inline-block text-sm font-semibold text-accent" to={'/datasets/' + dataset._id}>Preview dataset</Link>
      </section>
    </div>
    <Columns dataset={dataset} scores={report.columnQuality} />
  </div>
}
