import { Menu, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ThemeToggle } from '../../context/ThemeContext'
import Breadcrumbs from './Breadcrumbs'
import UserDropdown from './UserDropdown'

export default function Navbar({ page, openMenu, onLogout }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-border
      bg-sidebar px-3 sm:h-[76px] sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-1">
        <button aria-label="Open menu" className="icon-button lg:hidden" onClick={openMenu}><Menu size={21} /></button>
        <Breadcrumbs page={page} />
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        {!['/dashboard', '/upload', '/datasets', '/analysis', '/cleaning'].includes(page.path) && (
          <Link to="/upload" title="Upload Dataset" className="action max-sm:size-10 max-sm:px-0">
            <Plus size={18} /><span className="max-sm:sr-only">Upload Dataset</span>
          </Link>
        )}
        <ThemeToggle />
        <div className="hidden h-7 border-l border-border sm:block" />
        <UserDropdown onLogout={onLogout} />
      </div>
    </header>
  )
}
