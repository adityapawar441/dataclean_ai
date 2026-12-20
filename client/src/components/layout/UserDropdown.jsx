import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, LogOut } from 'lucide-react'
import { account } from '../../routes/navigation'
import Avatar, { UserSummary } from '../common/Avatar'

export default function UserDropdown({ onLogout }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const trigger = useRef(null)

  useEffect(() => {
    if (!open) return
    function dismiss(event) {
      if (!root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [open])

  return (
    <div ref={root} className="relative" onKeyDown={event => {
      if (event.key === 'Escape') { setOpen(false); trigger.current.focus() }
    }}>
      <button ref={trigger} aria-label="User menu" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-full">
        <Avatar /><ChevronDown size={16} className="hidden text-text-secondary sm:block" />
      </button>
      {open && (
        <div className="panel absolute top-full right-0 mt-3 max-h-[calc(100dvh-80px)] w-[min(260px,90vw)] overflow-auto p-2 shadow-lg">
          <div className="mb-1 border-b border-border p-2 pb-3"><UserSummary /></div>
          {account.map(({ path, title, icon: Icon }) => (
            <Link key={path} to={path} onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-lg p-3 text-sm hover:bg-active">
              <Icon size={17} />{title}
            </Link>
          ))}
          <hr className="my-1 border-border" />
          <button className="flex w-full items-center gap-3 rounded-lg p-3 text-sm text-red-600 hover:bg-active dark:text-red-300"
            onClick={() => { setOpen(false); trigger.current.focus(); onLogout() }}>
            <LogOut size={17} /> Logout
          </button>
        </div>
      )}
    </div>
  )
}
