export type IslandState = 'idle' | 'media' | 'notification' | 'timer' | 'focus' | 'expanded'

export interface Activity {
  kind: 'timer' | 'focus'
  endsAt: number
}
export interface Notice {
  id: number
  title: string
  detail: string
}

/** A notice interrupts briefly; otherwise the most deliberate activity wins. */
export function islandState(input: {
  expanded: boolean
  notice: Notice | null
  activity: Activity | null
  playing: boolean
}): IslandState {
  if (input.expanded) return 'expanded'
  if (input.notice) return 'notification'
  if (input.activity) return input.activity.kind
  return input.playing ? 'media' : 'idle'
}

export const SIZES: Record<IslandState, [number, number]> = {
  idle: [132, 30],
  media: [300, 40],
  notification: [340, 52],
  timer: [190, 36],
  focus: [210, 36],
  expanded: [400, 232],
}

export const LOW_BATTERY = [20, 10, 5]

/** The notice, if any, raised by moving from one battery reading to the next. */
export function batteryNotice(
  previous: { percent: number | null; onAc: boolean } | null,
  next: { percent: number | null; onAc: boolean },
): string | null {
  if (!previous) return null
  if (previous.onAc !== next.onAc) return next.onAc ? 'Charger connected' : 'Running on battery'
  const before = previous.percent
  const after = next.percent
  if (!next.onAc && before !== null && after !== null) {
    if (LOW_BATTERY.some((level) => before > level && after <= level)) return 'Battery low'
  }
  return null
}
