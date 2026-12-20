import useAuth from '../../hooks/useAuth'

export default function Avatar({ large = false }) {
  const { user } = useAuth()
  const parts = user.name.trim().split(/\s+/)
  const initials = [parts[0], ...(parts.length > 1 ? [parts.at(-1)] : [])]
    .map(part => Array.from(part)[0]).join('').toUpperCase()
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-blue-100 font-semibold
      text-blue-700 dark:bg-blue-900 dark:text-blue-100 ${large ? 'size-16 text-xl' : 'size-9 text-sm'}`}>
      {initials}
    </span>
  )
}

export function UserSummary() {
  const { user } = useAuth()
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar />
      <div className="min-w-0">
        <p title={user.name} className="truncate text-sm font-semibold">{user.name}</p>
        <p title={user.email} className="truncate text-xs text-text-secondary">{user.email}</p>
      </div>
    </div>
  )
}
