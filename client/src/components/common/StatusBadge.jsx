const tones = {
  success: 'bg-green-50 text-green-800 before:bg-success dark:bg-green-950 dark:text-green-200',
  error: 'bg-red-50 text-red-800 before:bg-error dark:bg-red-950 dark:text-red-200',
  pending: 'bg-amber-50 text-amber-800 before:bg-warning dark:bg-amber-950 dark:text-amber-200',
  neutral: 'bg-slate-100 text-slate-600 before:bg-slate-400 dark:bg-slate-700 dark:text-slate-200',
}

export default function StatusBadge({ tone = 'neutral', children }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold
        before:size-2 before:rounded-full sm:text-[13px] ${tones[tone]}`}
    >
      {children}
    </span>
  )
}
