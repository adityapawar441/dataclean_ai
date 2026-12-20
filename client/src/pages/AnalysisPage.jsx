import { lazy, Suspense, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CircleAlert, Copy, Rows3, TriangleAlert } from 'lucide-react'
import { useResource } from '../hooks/useDashboardSection'
import { getDatasets, pollProcessing } from '../services/datasets'
import { number } from '../utils/dashboard'
import AnalyzeButton from '../components/analysis/AnalyzeButton'
import CleanButton from '../components/cleaning/CleanButton'
import Downloads from '../components/library/Downloads'
import Findings from '../components/analysis/Findings'
import PageHeader from '../components/common/PageHeader'
import { DashboardSkeleton, SectionResult } from '../components/dashboard/DashboardSkeleton'

const tabs = ['Overview', 'Column Profiling', 'Detected Issues', 'Duplicate Records']
const Overview = lazy(() => import('../components/analysis/QualityOverview'))

function Report({ dataset, report }) {
  const [tab, setTab] = useState(0)
  const [issueType, setIssueType] = useState(null)
  const tabList = useRef(null)
  const cards = [
    ['Affected Rows', report.affectedRows, Rows3, 'text-accent'],
    ['Errors', report.errorCount, CircleAlert, 'text-error'],
    ['Warnings', report.warnings, TriangleAlert, 'text-amber-600'],
    ['Duplicate Records', report.issueSummary.duplicateRows, Copy, 'text-violet-500'],
  ]
  function select(next, type = null) {
    setIssueType(type)
    tabList.current.children[next].focus()
    setTab(next)
  }
  function move(e) {
    const last = tabs.length - 1
    const next = { ArrowLeft: tab === 0 ? last : tab - 1, ArrowRight: (tab + 1) % tabs.length, Home: 0, End: last }[e.key]
    if (typeof next !== 'number') return
    e.preventDefault()
    select(next)
  }
  return <>
    <dl className="metric-grid">
      {cards.map(([title, count, Icon, color]) => <div key={title} className="panel p-4 sm:p-5">
        <dt className="muted flex items-center justify-between gap-2 text-sm font-medium max-sm:min-h-10">
          {title}<Icon className={'shrink-0 ' + color} size={18} />
        </dt>
        <dd className="mt-2 text-2xl font-semibold">{number(count)}</dd>
      </div>)}
    </dl>
    <section className="panel p-4 sm:p-6">
      <div ref={tabList} role="tablist" aria-label="Analysis details" onKeyDown={move}
        className="mb-5 grid grid-cols-2 gap-1 border-b border-border sm:flex sm:gap-5">
        {tabs.map((label, i) => <button key={label} id={'tab-' + i} role="tab" aria-selected={tab === i}
          aria-controls="report" tabIndex={tab === i ? 0 : -1} onClick={() => select(i)}
          className="border-b-2 border-transparent py-3 text-xs font-semibold text-text-secondary aria-selected:border-primary aria-selected:text-accent max-sm:aria-selected:bg-active min-[380px]:text-sm sm:pt-0">
          {label}
        </button>)}
      </div>
      <div id="report" role="tabpanel" aria-labelledby={'tab-' + tab} className="space-y-4">
        {tab === 0 ? <Suspense fallback={<DashboardSkeleton cards label="quality scores" />}>
          <Overview dataset={dataset} report={report} review={type => select(type === 'duplicate' ? 3 : 2, type)} />
        </Suspense> : <Findings key={tab} dataset={dataset} tab={tab} issueType={issueType} />}
      </div>
    </section>
  </>
}

function Details({ id }) {
  const dataset = useResource(getDatasets, '/' + id)
  const analysis = useResource(getDatasets, '/' + id + '/analysis', {}, 0, pollProcessing)
  const processing = analysis.data?.status === 'processing'
  return <SectionResult resource={dataset} label="dataset">{item =>
    <SectionResult resource={analysis} label="analysis">{report => <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader title={item.originalName}>
          {processing ? 'Checking all records…' : report._id ? 'Analyzed ' + new Date(report.updatedAt).toLocaleString() :
            'Run analysis to inspect this CSV for data quality issues.'}
        </PageHeader>
        <div className="flex flex-wrap gap-2">
          <AnalyzeButton item={{ ...item, status: report.status }} refresh={analysis.retry} />
          <CleanButton item={item} />
        </div>
      </div>
      <Downloads item={item} run={report._id} />
      {report._id && <Report key={report._id} dataset={item} report={report} />}
    </>}</SectionResult>
  }</SectionResult>
}

export default function AnalysisPage() {
  const { datasetId } = useParams()
  return <div className="space-y-5">
    <Link className="inline-flex items-center gap-2 text-sm font-semibold text-accent" to="/analysis">
      <ArrowLeft size={16} />Back to Data Analysis
    </Link>
    {/^[a-f0-9]{24}$/i.test(datasetId) ? <Details key={datasetId} id={datasetId} /> : <p role="alert">Invalid dataset ID.</p>}
  </div>
}
