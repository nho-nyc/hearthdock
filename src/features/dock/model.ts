import type { AppEntry, Pin, Running } from '../../ipc/types'

export interface DockItem {
  key: string
  label: string
  kind: Pin['kind']
  pinId: string | null
  appId: string | null
  running: boolean
  windows: number
}

export function dockItems(
  pins: Pin[],
  running: Running[],
  apps: AppEntry[],
  showRunning: boolean,
): DockItem[] {
  const open = new Map<string, number>()
  for (const r of running) {
    if (r.appId) open.set(r.appId, (open.get(r.appId) ?? 0) + r.windows)
  }
  const items: DockItem[] = pins.map((pin) => {
    const appId = pin.kind === 'app' ? pin.target : null
    const windows = appId ? (open.get(appId) ?? 0) : 0
    return {
      key: pin.id,
      label: pin.label,
      kind: pin.kind,
      pinId: pin.id,
      appId,
      running: windows > 0,
      windows,
    }
  })
  if (showRunning) {
    const pinned = new Set(items.map((i) => i.appId))
    for (const [appId, windows] of open) {
      const app = apps.find((a) => a.id === appId)
      if (app && !pinned.has(appId)) {
        items.push({
          key: `run:${appId}`,
          label: app.name,
          kind: 'app',
          pinId: null,
          appId,
          running: true,
          windows,
        })
      }
    }
  }
  return items
}

/** Move `dragged` to the position currently held by `target`. */
export function reorder(pins: Pin[], dragged: string, target: string): Pin[] {
  const from = pins.findIndex((p) => p.id === dragged)
  const to = pins.findIndex((p) => p.id === target)
  if (from < 0 || to < 0 || from === to) return pins
  const next = [...pins]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved!)
  return next
}

export function newPinId(): string {
  return `pin-${crypto.randomUUID()}`.slice(0, 64)
}

/** Cosine falloff: full size under the pointer, none beyond `reach`. */
export function magnification(distance: number, reach: number, max: number): number {
  const d = Math.abs(distance)
  if (d >= reach || max <= 1) return 1
  return 1 + (max - 1) * Math.cos((d / reach) * (Math.PI / 2))
}

export interface DockMetrics {
  length: number
  thickness: number
}

export const PADDING = 9

export function dockMetrics(count: number, iconSize: number, spacing: number): DockMetrics {
  // Launcher, files and settings buttons are always present, plus a divider.
  const slots = count + 3
  return {
    length: slots * iconSize + (slots - 1) * spacing + PADDING * 2 + 10,
    thickness: iconSize + PADDING * 2 + 6,
  }
}
