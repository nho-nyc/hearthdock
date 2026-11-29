import { useEffect, useState } from 'react'

/** The current time, re-rendering on each boundary of `stepMs` (aligned, not drifting). */
export function useNow(stepMs: number): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      timer = setTimeout(
        () => {
          setNow(new Date())
          schedule()
        },
        stepMs - (Date.now() % stepMs) + 5,
      )
    }
    setNow(new Date())
    schedule()
    return () => clearTimeout(timer)
  }, [stepMs])
  return now
}
