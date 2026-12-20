import { LogOut, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { management, workspace } from '../../routes/navigation'
import Brand from '../common/Brand'
import Avatar, { UserSummary } from '../common/Avatar'

function LinkGroup({ name, items, compact, close }) {
  return (
    <nav aria-label={name} className="space-y-1">
      {!compact && <h2 className="mb-3 px-3 text-[11px] font-semibold tracking-[0.11em] text-text-secondary uppercase">{name}</h2>}
      {items.map(({ path, title, icon: Icon }) => (
        <NavLink key={path} to={path} onClick={close} title={compact ? title : undefined} aria-label={title}
          className={({ isActive }) => `flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium
            ${compact ? 'justify-center' : ''} ${isActive ? 'bg-active font-semibold text-accent' : 'muted hover:bg-background'}`}>
          <Icon size={19} strokeWidth={1.8} className="shrink-0" />
          {!compact && title}
        </NavLink>
      ))}
    </nav>
  )
}

export default function Sidebar({ compact, toggle, close, onLogout }) {
  const Icon = close ? X : compact ? PanelLeftOpen : PanelLeftClose
  const label = close ? 'Close menu' : compact ? 'Expand sidebar' : 'Collapse sidebar'
  return (
    <aside className="flex h-full flex-col overflow-x-hidden overflow-y-auto border-r border-border bg-sidebar whitespace-nowrap">
      <div className={`flex shrink-0 items-center justify-between px-4 ${compact ? 'flex-col gap-3 py-4' : 'h-[76px]'}`}>
        <div onClick={close}><Brand compact={compact} to="/dashboard" /></div>
        <button className="icon-button" aria-label={label} title={label} onClick={close || toggle}><Icon size={18} /></button>
      </div>
      <div className="flex-1 space-y-7 px-3 py-6">
        <LinkGroup name="Main workspace" items={workspace} compact={compact} close={close} />
        {compact && <hr className="border-border" />}
        <LinkGroup name="Management" items={management} compact={compact} close={close} />
      </div>
      <div className={`flex items-center gap-1 border-t border-border p-4 ${compact ? 'flex-col' : ''}`}>
        <Link to="/profile" onClick={close} title="My Profile" aria-label="My Profile" className="min-w-0 flex-1 rounded-lg">
          {compact ? <Avatar /> : <UserSummary />}
        </Link>
        <button onClick={onLogout} title="Logout" aria-label="Logout" className="icon-button"><LogOut size={18} /></button>
      </div>
    </aside>
  )
}
