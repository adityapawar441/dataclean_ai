import { Link, useOutletContext } from 'react-router-dom'
import { ChevronRight, LogOut, Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { account } from '../routes/navigation'
import PageHeader from '../components/common/PageHeader'

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { onLogout } = useOutletContext()
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Settings">Manage your workspace appearance and account.</PageHeader>
      <section className="panel p-6">
        <h2 className="mb-4 text-lg font-semibold">Appearance</h2>
        <div className="flex gap-3">
          {[['light', Sun], ['dark', Moon]].map(([mode, Icon]) => (
            <button key={mode} aria-pressed={theme === mode} onClick={() => setTheme(mode)}
              className="quiet capitalize aria-pressed:border-primary aria-pressed:bg-active aria-pressed:text-accent">
              <Icon size={18} />{mode}
            </button>
          ))}
        </div>
      </section>
      <section className="panel p-6">
        <h2 className="mb-2 text-lg font-semibold">Account management</h2>
        {account.filter(item => item.path !== '/settings').map(({ path, title, icon: Icon }) => (
          <Link key={path} to={path} className="flex items-center gap-3 border-b border-border py-4 text-sm hover:text-accent">
            <Icon size={18} />{title}<ChevronRight className="ml-auto" size={17} />
          </Link>
        ))}
        <button onClick={onLogout} className="mt-5 flex items-center gap-3 text-sm font-medium text-red-700 dark:text-red-300">
          <LogOut size={18} />Logout
        </button>
      </section>
    </div>
  )
}
