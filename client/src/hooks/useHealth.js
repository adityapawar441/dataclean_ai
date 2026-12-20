import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { getHealth } from '../services/health'

export default function useHealth() {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    async function check() {
      try {
        const health = await getHealth(signal)
        if (signal.aborted) return
        setResult({
          connected: true,
          database: health.database,
          checkedAt: new Date(health.timestamp),
        })
        if (attempt > 0) toast.success('Status refreshed', { id: 'health' })
      } catch {
        if (signal.aborted) return
        setResult({ connected: false, database: 'unknown', checkedAt: new Date() })
      }
    }

    check()
    return () => controller.abort()
  }, [attempt])

  function refresh() {
    toast.dismiss('health')
    setResult(null)
    setAttempt((value) => value + 1)
  }

  return { result, refresh, checking: result === null }
}
