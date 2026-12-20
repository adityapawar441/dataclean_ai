import { CalendarDays, ChevronDown, CloudUpload, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'

function DateRangeFilter({ range, onChange }) {
  return (
    <label className="relative flex items-center max-sm:flex-1">
      <CalendarDays size={16} className="pointer-events-none absolute left-3 text-text-secondary" />
      <select className="quiet w-full cursor-pointer appearance-none pr-8 pl-9" aria-label="Date range"
        value={range} onChange={event => onChange(event.target.value)}>
        <option value="7d">Last 7 days</option>
        <option value="30d">Last 30 days</option>
        <option value="90d">Last 90 days</option>
        <option value="all">All time</option>
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5" size={15} />
    </label>
  )
}

export default function DashboardHeader({ range, onChange, onRefresh, loading }) {
  const { user } = useAuth()
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="mb-1 text-xs font-medium text-text-secondary">{today}</p>
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight wrap-anywhere sm:text-[28px]">
          Welcome back, {user.name.split(/\s+/)[0]}!
        </h1>
        <p className="muted mt-1.5 text-sm">Monitor, analyze and improve your data quality.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
        <button type="button" title="Refresh dashboard" aria-label="Refresh dashboard" className="quiet size-10 px-0"
          disabled={loading} onClick={onRefresh}>
          <RefreshCw size={17} className={loading ? 'motion-safe:animate-spin' : ''} />
        </button>
        <DateRangeFilter range={range} onChange={onChange} />
        <Link to="/upload" aria-label="Upload Dataset" className="action max-sm:px-3">
          <CloudUpload size={18} /><span>Upload<span className="max-[420px]:hidden"> Dataset</span></span>
        </Link>
      </div>
    </div>
  )
}
