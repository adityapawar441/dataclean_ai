import { ArrowUpRight, CloudUpload, ScanSearch, WandSparkles } from 'lucide-react'
import { Link } from 'react-router-dom'

const actions = [
  ['/upload', 'Upload Dataset', 'Import a CSV file', CloudUpload, 'bg-active text-accent'],
  ['/analysis', 'Analyze Data', 'Inspect data quality issues', ScanSearch, 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300'],
  ['/cleaning', 'Clean Dataset', 'Review and correct values', WandSparkles, 'bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-300'],
]

function QuickActionCard({ action }) {
  const [to, label, description, Icon, color] = action
  return (
    <Link to={to} className="group flex items-center gap-3 rounded-xl border border-border px-3 py-2.5 hover:border-primary/50 hover:bg-background">
      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${color}`}><Icon size={18} /></span>
      <div className="flex-1">
        <h3 className="text-sm font-semibold">{label}</h3>
        <p className="text-xs leading-5 text-text-secondary">{description}</p>
      </div>
      <ArrowUpRight size={17} className="text-text-secondary group-hover:text-accent" />
    </Link>
  )
}

export default function QuickActions() {
  return (
    <section className="panel p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-1">
        <h2 className="panel-title">Quick Actions</h2>
      </div>
      <div className="space-y-2">{actions.map(action => <QuickActionCard key={action[0]} action={action} />)}</div>
    </section>
  )
}
