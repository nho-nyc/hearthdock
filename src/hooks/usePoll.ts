import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Poll `fetcher` while the window is visible. The next request is scheduled only
 * after the previous one finishes, so slow calls never pile up.
 */
export function usePoll<T>(fetcher: () => Promise<T>, intervalMs: number, enabled = true) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const latest = useRef(fetcher)
  useEffect(() => {
    latest.current = fetcher
  })
  const [tick, setTick] = useState(0)
  const refresh = useCallback(() => setTick((n) => n + 1), [])

  useEffect(() => {
    if (!enabled) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const run = async () => {
      clearTimeout(timer)
      if (document.visibilityState === 'hidden') return
      try {
        const value = await latest.current()
        if (stopped) return
        setData(() => value)
        setError(null)
      } catch (e) {
        if (!stopped) setError(String(e))
      }
      if (!stopped) {
        clearTimeout(timer)
        timer = setTimeout(run, intervalMs)
      }
    }
    const onVisibility = () => void run()
    document.addEventListener('visibilitychange', onVisibility)
    void run()
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [intervalMs, enabled, tick])

  return { data, error, refresh }
}
