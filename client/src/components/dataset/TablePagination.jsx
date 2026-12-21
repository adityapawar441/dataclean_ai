import { ChevronLeft, ChevronRight } from 'lucide-react'
import { number } from '../../utils/dashboard'

export default function TablePagination({ data, update, noun }) {
  const { page, pages, total, limit } = data
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <span className="muted" aria-live="polite">
        {page <= pages
          ? `${number((page - 1) * limit + 1)}–${number(Math.min(page * limit, total))} of ${number(total)} ${noun}`
          : `No ${noun} on this page`}
      </span>
      <div className="flex items-center gap-3">
        <button className="quiet" aria-label="Previous page" disabled={page <= 1}
          onClick={() => update({ page: page - 1 })}><ChevronLeft size={16} /></button>
        {page} / {number(Math.max(1, pages))}
        <button className="quiet" aria-label="Next page" disabled={page >= pages}
          onClick={() => update({ page: page + 1 })}><ChevronRight size={16} /></button>
      </div>
    </nav>
  )
}
