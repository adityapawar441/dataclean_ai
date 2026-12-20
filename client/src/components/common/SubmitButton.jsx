import { ArrowRight, LoaderCircle } from 'lucide-react'

export default function SubmitButton({ busy, error, children }) {
  return (
    <div>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}
      <button type="submit" disabled={busy} aria-busy={busy}
        className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl bg-button px-5 text-[15px]
          font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-wait disabled:opacity-75">
        {children}
        {busy ? <LoaderCircle aria-hidden="true" size={19} className="motion-safe:animate-spin" /> :
          <ArrowRight size={19} aria-hidden="true" />}
      </button>
    </div>
  )
}
