import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useResource } from '../../hooks/useDashboardSection'
import { getDatasets } from '../../services/datasets'
import { number, score } from '../../utils/dashboard'
import { SectionResult } from '../dashboard/DashboardSkeleton'
import TablePagination from '../dataset/TablePagination'
import { PdfButton } from './Downloads'

const points = n => n == null ? 'N/A' : (n > 0 ? '+' : '') + n + ' pp'
const metrics = ['completeness','uniqueness','validity','consistency']
const tick = { fill:'var(--color-text-secondary)', fontSize:12 }

function Results({ data, setPage }) {
  const { before, after, changes, records } = data
  const chart = metrics.map(key => ({
    name:key[0].toUpperCase()+key.slice(1), Before:before.breakdown?.[key]?.score, After:after.breakdown?.[key]?.score,
  }))
  const rows = [
    ['Quality score', score(before.qualityScore), score(after.qualityScore), points(changes.improvement)],
    ['Rows', number(before.rows), number(after.rows), number(after.rows-before.rows)],
    ['Columns', number(before.columns), number(after.columns), number(after.columns-before.columns)],
    ['Missing cells', number(before.issueSummary.missingValues),number(after.issueSummary.missingValues),number(changes.missingResolved)+' resolved'],
    ['Duplicates',number(before.issueSummary.duplicateRows),number(after.issueSummary.duplicateRows),number(changes.duplicateReduction)+' fewer'],
    ...chart.slice(2).map(row => [row.name,score(row.Before),score(row.After),points(changes[row.name.toLowerCase()])]),
  ]
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="panel-title">Quality change · {points(changes.improvement)}</h3>
        <p className="muted mt-1 text-xs">Scores use percentage points (pp). Negative reductions indicate an increase.</p></div>
      <PdfButton datasetId={after.id} beforeId={before.id} />
    </div>
    <div className="grid items-center gap-4 xl:grid-cols-2">
      <div className="table-frame hidden sm:block" tabIndex={0}>
        <table className="w-full whitespace-nowrap text-left tabular-nums">
          <thead><tr>{['Measure','Before','After','Change'].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row[0]}>{row.map((v,i) => <td key={i}>{v}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <dl className="divide-y divide-border rounded-xl border border-border sm:hidden">
        {rows.map(([label,a,b,change]) => <div key={label} className="p-3 text-sm">
          <dt className="font-semibold">{label}</dt>
          <dd className="mt-2 flex gap-4 tabular-nums">
            <span><span className="muted block text-xs">Before</span>{a}</span>
            <span><span className="muted block text-xs">After</span>{b}</span>
            <span className="ml-auto text-right"><span className="muted block text-xs">Change</span>{change}</span>
          </dd>
        </div>)}
      </dl>
      <div className="h-72 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chart} layout="vertical" margin={{right:14}}>
            <CartesianGrid horizontal={false} stroke="var(--color-border)" />
            <XAxis domain={[0,100]} type="number" tick={tick} unit="%" tickCount={3} />
            <YAxis dataKey="name" type="category" tick={tick} width={101} />
            <Tooltip formatter={score} cursor={{fill:'var(--color-active)'}} contentStyle={{background:'var(--color-surface)',borderRadius:10}} />
            <Legend />
            <Bar dataKey="Before" fill="#64748b" radius={[0,4,4,0]} isAnimationActive={false} />
            <Bar dataKey="After" fill="#3b82f6" radius={[0,4,4,0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
    <h3 className="font-semibold">Record changes</h3>
    {records ? <>
      <p className="text-sm">{number(records.added)} added · {number(records.removed)} removed · {number(records.modified)} modified across shared columns</p>
      {!!records.total && <>
        <div className="table-frame" tabIndex={0}>
          <table className="w-full whitespace-nowrap text-left">
            <thead><tr>{['Row ID','Change','Before','After'].map(h => <th key={h}>{h}</th>)}</tr></thead>
            <tbody>{records.rows.map(row => <tr key={row.id}><td>{row.id}</td><td className="capitalize">{row.type}</td>
              <td>{row.before ?? '—'}</td><td>{row.after ?? '—'}</td></tr>)}</tbody>
          </table>
        </div>
        <TablePagination data={records} noun="records" update={({page}) => setPage(page)} />
      </>}
    </> : <p className="muted text-sm">These versions predate shared row identifiers. Only aggregate changes are available.</p>}
  </div>
}

export default function Comparison({ before, after }) {
  const [page,setPage] = useState(1)
  const resource = useResource(getDatasets,'/'+before+'/compare',{ after,page })
  return <SectionResult resource={resource} label="version comparison">
    {data => <Results data={data} setPage={setPage} />}
  </SectionResult>
}
