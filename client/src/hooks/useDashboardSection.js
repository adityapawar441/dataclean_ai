import { useEffect, useState } from 'react'
import { getDashboardSection } from '../services/dashboard'

export default function useDashboardSection(section, params, refresh) {
  return useResource(getDashboardSection, section, params, refresh)
}

export function useResource(load, section, params = {}, refresh = 0, pollDelay) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)
  const query = new URLSearchParams(params).toString()
  const key = `${section}:${query}:${refresh}:${attempt}`

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function fetchData() {
      try {
        const data = await load(section, query, signal)
        if (signal.aborted) return
        setResult({ key, data })
        // Background checks keep the current content mounted and never overlap.
        const delay = pollDelay?.(data)
        if (delay) timer = setTimeout(fetchData, delay)
      } catch (error) {
        if (!signal.aborted) setResult({ key, failed: true, message: error.response?.data?.message })
      }
    }
    // Defer dispatch so a StrictMode remount cancels the first scheduled request.
    let timer = setTimeout(fetchData, 0)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [load, section, query, key, pollDelay])

  if (result?.key !== key) return { loading: true }
  return { ...result, retry: () => setAttempt(value => value + 1) }
}
