import { useEffect, useRef } from 'react'
import Sidebar from './Sidebar'

export default function MobileSidebar({ close, onLogout }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    const desktop = matchMedia('(min-width: 64rem)')
    desktop.addEventListener('change', close)
    dialog.showModal()
    return () => {
      desktop.removeEventListener('change', close)
      dialog.close()
    }
  }, [close])

  return (
    <dialog aria-label="Navigation" ref={ref} onCancel={close}
      onClick={event => { if (event.target === ref.current) close() }}
      className="drawer m-0 h-dvh max-h-none w-[min(290px,91vw)] bg-sidebar text-text-primary backdrop:bg-slate-950/40">
      <Sidebar close={close} onLogout={onLogout} />
    </dialog>
  )
}
