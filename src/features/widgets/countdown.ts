export interface Remaining {
  done: boolean
  days: number
  hours: number
  minutes: number
  seconds: number
}

export function remaining(target: number, now: number): Remaining {
  const total = Math.max(0, Math.ceil((target - now) / 1000))
  return {
    done: total === 0,
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  }
}

/** The epoch time of a `datetime-local` value, or null when unset or invalid. */
export function parseTarget(value: unknown): number | null {
  if (typeof value !== 'string' || !value) return null
  const time = new Date(value).getTime()
  return Number.isFinite(time) ? time : null
}
