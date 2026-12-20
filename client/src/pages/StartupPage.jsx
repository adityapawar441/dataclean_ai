import { Activity, AppWindow, ArrowUpRight, Clock3, Database, RefreshCw, Server } from 'lucide-react'
import logo from '../assets/dataclean.svg'
import StatusRow from '../components/common/StatusRow'
import useHealth from '../hooks/useHealth'
import { healthUrl } from '../services/health'
import { Link } from 'react-router-dom'

const pending = { value: 'Checking…', tone: 'pending' }
const databaseStates = {
  connected: { value: 'Connected', tone: 'success' },
  disconnected: { value: 'Disconnected' },
  connecting: { value: 'Connecting', tone: 'pending' },
  disconnecting: { value: 'Disconnecting', tone: 'pending' },
  uninitialized: { value: 'Not initialized' },
}

function backendStatus(result) {
  if (!result) return pending
  if (result.connected) return { value: 'Connected', tone: 'success' }
  return { value: 'Unreachable', tone: 'error' }
}

export default function StartupPage() {
  const { result, checking, refresh } = useHealth()
  const database = checking
    ? pending
    : databaseStates[result.database] ?? { value: 'Unknown' }

  return (
    <main className="grid min-h-svh place-items-center overflow-hidden px-4 py-8">
      <div className="w-full max-w-[600px]">
        <header className="relative isolate mb-9 text-center sm:mb-11">
          <div aria-hidden="true" className="brand-grid absolute -top-20 -left-1/4 -z-10 h-72 w-[150%]" />
          <img src={logo} alt="" className="mx-auto mb-4 w-28 sm:w-36" />
          <h1 className="text-4xl font-bold tracking-[-0.05em] sm:text-[44px]">DataClean</h1>
          <p className="mt-2 text-base tracking-[-0.015em] text-text-secondary sm:text-lg">
            Smart Dataset Quality Analyzer
          </p>
        </header>

        <section
          aria-labelledby="status-title"
          className="overflow-hidden rounded-3xl border border-border bg-surface shadow-card"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-5 sm:px-7">
            <h2
              id="status-title"
              className="flex items-center gap-2 text-base font-semibold tracking-tight sm:gap-3 sm:text-lg"
            >
              <Activity aria-hidden="true" size={22} className="text-accent" />
              System status
            </h2>
            <button
              type="button"
              onClick={refresh}
              disabled={checking}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-button px-3 text-sm font-medium
                text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-wait disabled:opacity-80 sm:px-4"
            >
              <RefreshCw aria-hidden="true" size={16} className={checking ? 'motion-safe:animate-spin' : ''} />
              Refresh
            </button>
          </div>

          <dl aria-live="polite" aria-busy={checking} className="divide-y divide-border/80 px-4 sm:px-7">
            <StatusRow icon={AppWindow} label="Application" value="Initialized" tone="success" />
            <StatusRow icon={Server} label="Backend API" {...backendStatus(result)} />
            <StatusRow icon={Database} label="MongoDB" {...database} />
          </dl>

          {result?.connected === false && (
            <p role="alert" className="mx-4 mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200 sm:mx-7">
              Couldn’t reach the API. Check that the server is running, then refresh.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border
            bg-background/70 px-4 py-4 text-xs sm:px-7 sm:text-sm">
            <span className="flex items-center gap-2 text-text-secondary">
              <Clock3 size={15} className="max-[360px]:hidden" aria-hidden="true" />
              {checking ? 'Checking status…' : (
                <span>
                  Last checked{' '}
                  <time dateTime={result.checkedAt.toISOString()}>{result.checkedAt.toLocaleTimeString()}</time>
                </span>
              )}
            </span>
            <a
              href={healthUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 rounded-sm font-medium text-accent hover:underline"
            >
              API health
              <ArrowUpRight size={16} aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
        </section>
        <div className="mt-6 text-center">
          <Link className="text-sm font-semibold text-accent hover:underline" to="/">Back to DataClean</Link>
        </div>
      </div>
    </main>
  )
}
