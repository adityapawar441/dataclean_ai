import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import toast from 'react-hot-toast'
import useAuth from '../../hooks/useAuth'
import { pages } from '../../routes/navigation'
import { errorMessage } from '../../services/auth'
import ConfirmDialog from '../common/ConfirmDialog'
import Sidebar from './Sidebar'
import Navbar from './Navbar'
import MobileSidebar from './MobileSidebar'

const explorer = { path: '/datasets/:id', title: 'Dataset Preview' }
const analysis = { path: '/analysis/:datasetId', title: 'Analysis Results' }
const cleaning = { path: '/cleaning/:datasetId', title: 'Data Cleaning' }

export default function AppLayout() {
  const { logout } = useAuth()
  const { pathname } = useLocation()
  const route = pathname.toLowerCase().replace(/\/+$/, '')
  const page = pages.find(item => item.path === route)
    ?? (route.startsWith('/history/') ? pages.find(item => item.path === '/history') : null)
    ?? (route.startsWith('/cleaning/') ? cleaning : null)
    ?? (route.startsWith('/datasets/') ? explorer : route.startsWith('/analysis/') ? analysis : pages[0])
  const [compact, setCompact] = useState(() => {
    try { return localStorage.getItem('dataclean.compact') === 'true' } catch { return false }
  })
  const [mobile, setMobile] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const closeMenu = useCallback(() => setMobile(false), [])

  useEffect(() => {
    closeMenu()
    document.title = page.title + ' – DataClean'
    window.scrollTo(0, 0)
    return () => { document.title = 'DataClean – Smart Dataset Quality Analyzer' }
  }, [page, pathname, closeMenu])

  function toggle() {
    setCompact(!compact)
    try { localStorage.setItem('dataclean.compact', String(!compact)) } catch { /* Use this tab only. */ }
  }

  function onLogout() {
    closeMenu()
    setConfirming(true)
  }

  async function signOut() {
    if (busy) return
    setBusy(true)
    try {
      await logout()
      toast.success('Signed out')
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <div className="flex min-h-dvh">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:z-40 focus:bg-surface focus:p-3">Skip to content</a>
      <div className={`sticky top-0 hidden h-dvh shrink-0 transition-[width] duration-200 lg:block ${compact ? 'w-[76px]' : 'w-[250px]'}`}>
        <Sidebar compact={compact} toggle={toggle} onLogout={onLogout} />
      </div>
      {mobile && <MobileSidebar close={closeMenu} onLogout={onLogout} />}
      <div className="min-w-0 flex-1">
        <Navbar key={pathname} page={page} openMenu={() => setMobile(true)} onLogout={onLogout} />
        <main id="content" tabIndex={-1} className="mx-auto max-w-[1320px] p-4 sm:p-6 lg:p-8 xl:p-10">
          <Outlet context={{ onLogout }} />
        </main>
      </div>
      {confirming && (
        <ConfirmDialog title="Log out of DataClean?" confirm="Log out" busy={busy}
          onConfirm={signOut} onClose={() => setConfirming(false)}>
          You’ll be signed out on all devices. Sign in again to access your workspace.
        </ConfirmDialog>
      )}
    </div>
  )
}
