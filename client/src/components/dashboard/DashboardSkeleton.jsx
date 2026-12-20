import { RotateCw } from 'lucide-react'

export function DashboardSkeleton({ cards = false, label = 'dashboard data' }) {
  return (
    <div role="status" className={cards ? 'metric-grid' : ''}>
      <span className="sr-only">Loading {label}</span>
      {Array.from({ length: cards ? 4 : 1 }, (_, i) => (
        <div key={i} className={`space-y-4 motion-safe:animate-pulse ${cards ? 'panel p-5' : 'py-6'}`}>
          <div className="h-5 w-2/3 rounded bg-border" />
          <div className={`rounded bg-background ${cards ? 'h-9 w-1/3' : 'h-28'}`} />
          <div className="h-3 w-1/2 rounded bg-border" />
        </div>
      ))}
    </div>
  )
}

export function SectionResult({ resource, cards, label, children }) {
  if (resource.loading) return <DashboardSkeleton cards={cards} label={label} />
  if (resource.failed) {
    return (
      <div className={`flex flex-col items-center justify-center gap-3 py-8 ${cards ? 'panel' : ''}`}>
        <p role="alert" className="muted text-sm">{resource.message || `Couldn’t load ${label}.`}</p>
        <button className="quiet" onClick={resource.retry}><RotateCw size={15} />Retry</button>
      </div>
    )
  }
  return children(resource.data)
}
