import { ChevronRight, PanelsTopLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Breadcrumbs({ page }) {
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-3 text-sm">
      <Link to="/dashboard" className="hidden items-center gap-2 text-text-secondary hover:text-accent md:flex">
        <PanelsTopLeft size={17} />Workspace
      </Link>
      <ChevronRight size={15} className="hidden text-slate-400 md:block" />
      <span className="truncate font-semibold" aria-current="page">{page.title}</span>
    </nav>
  )
}
