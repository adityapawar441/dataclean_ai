import { useEffect, useId, useRef } from 'react'

export default function ConfirmDialog({ title, children, confirm, onConfirm, onClose, busy, destructive = true }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} aria-labelledby={id + '-title'} aria-describedby={id + '-body'} aria-busy={busy}
      onCancel={event => { event.preventDefault(); if (!busy) onClose() }}
      className="panel m-auto w-[min(410px,92vw)] p-6 text-text-primary backdrop:bg-slate-950/45">
      <h2 id={id + '-title'} className="max-h-32 overflow-auto text-xl font-semibold wrap-anywhere">{title}</h2>
      <p id={id + '-body'} className="muted my-4 max-h-[50vh] overflow-auto text-sm leading-6 wrap-anywhere">{children}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button className="quiet" disabled={busy} onClick={onClose}>Cancel</button>
        <button className={destructive ? 'action bg-red-600 hover:bg-red-700' : 'action'} disabled={busy} onClick={onConfirm}>{confirm}</button>
      </div>
    </dialog>
  )
}
