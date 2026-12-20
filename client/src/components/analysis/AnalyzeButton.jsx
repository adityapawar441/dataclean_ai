import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChartColumn, LoaderCircle, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import { analyzeDataset } from '../../services/datasets'
import { errorMessage } from '../../services/auth'

export default function AnalyzeButton({ item, compact, refresh }) {
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const path = '/analysis/' + item._id
  const done = ['analyzed', 'cleaned', 'completed'].includes(item.status)
  const processing = busy || item.status === 'processing'
  const label = processing ? 'Processing…' : done ? (refresh ? 'Reanalyze' : 'View Analysis') : 'Analyze Dataset'
  const Icon = processing ? LoaderCircle : done && refresh ? RefreshCw : ChartColumn
  const props = {
    className: compact ? 'icon-button text-accent' : 'action',
    title: label, 'aria-label': label,
  }
  const content = <><Icon size={17} className={processing ? 'motion-safe:animate-spin' : ''} />{!compact && label}</>
  if (!refresh && (done || item.status === 'processing')) return <Link to={path} {...props}>{content}</Link>

  async function start() {
    if (processing) return
    setBusy(true)
    try {
      await analyzeDataset(item._id)
      if (!mounted.current) return
      if (refresh) refresh()
      else navigate(path)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  return <button {...props} disabled={processing} aria-busy={processing} onClick={start}>{content}</button>
}
