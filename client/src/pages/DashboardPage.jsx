import { lazy, Suspense, useCallback, useState } from 'react'
import DashboardHeader from '../components/dashboard/DashboardHeader'
import Metrics from '../components/dashboard/StatCard'
import QualityBreakdown from '../components/dashboard/QualityBreakdown'
import QuickActions from '../components/dashboard/QuickActions'
import { DashboardSkeleton, SectionResult } from '../components/dashboard/DashboardSkeleton'
import ChartEmptyState from '../components/charts/ChartEmptyState'
import IssueDistributionChart from '../components/charts/IssueDistributionChart'
import RecentDatasetsTable from '../components/dataset/RecentDatasetsTable'
import useDashboardSection from '../hooks/useDashboardSection'

const QualityTrendChart = lazy(() => import('../components/charts/QualityTrendChart'))

export default function DashboardPage() {
  const [range, setRange] = useState('30d')
  const [refresh, setRefresh] = useState(0)
  const [filters, setFilters] = useState({ search: '', sort: 'createdAt', order: 'desc', page: 1 })
  const update = useCallback(changes => setFilters(current => ({ ...current, ...changes })), [])

  const summary = useDashboardSection('summary', { range }, refresh)
  const trend = useDashboardSection('quality-trend', { range }, refresh)
  const issues = useDashboardSection('issues', { range }, refresh)
  const recent = useDashboardSection('recent-datasets', { range, ...filters }, refresh)
  const loading = [summary, trend, issues, recent].some(section => section.loading)

  function changeRange(next) {
    setRange(next)
    update({ page: 1 })
  }

  return (
    <div className="space-y-5">
      <DashboardHeader range={range} onChange={changeRange} loading={loading}
        onRefresh={() => setRefresh(value => value + 1)} />
      <SectionResult resource={summary} label="dashboard metrics" cards>
        {data => <Metrics data={data} />}
      </SectionResult>
      <div className="dashboard-row">
        <section className="panel flex min-w-0 flex-col p-5">
          <h2 className="panel-title">Data Quality Trend</h2>
          <p className="mt-1 text-sm text-text-secondary">Daily average quality score</p>
          <SectionResult resource={trend} label="quality trend">
            {data => data.length ? (
              <Suspense fallback={<DashboardSkeleton />}><QualityTrendChart data={data} /></Suspense>
            ) : <ChartEmptyState />}
          </SectionResult>
        </section>
        <section className="panel min-w-0 p-5">
          <h2 className="panel-title">Data Issues Distribution</h2>
          <SectionResult resource={issues} label="issue distribution">
            {data => <IssueDistributionChart data={data} />}
          </SectionResult>
        </section>
      </div>
      <div className="dashboard-row">
        <section className="panel p-5">
          <h2 className="panel-title">Dataset Quality Overview</h2>
          <SectionResult resource={summary} label="quality breakdown">
            {data => <QualityBreakdown data={data} />}
          </SectionResult>
        </section>
        <QuickActions />
      </div>
      <RecentDatasetsTable resource={recent} filters={filters} update={update} />
    </div>
  )
}
