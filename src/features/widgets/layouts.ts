import type { Widget } from '../../ipc/types'

/**
 * Apply a saved arrangement without ever losing data: widgets that still exist keep
 * their current content, and widgets missing from the layout are hidden, not removed.
 * Returns null when the result would exceed the widget limit.
 */
export function applyLayout(current: Widget[], saved: Widget[], limit: number): Widget[] | null {
  const now = new Map(current.map((w) => [w.id, w]))
  const arranged = saved.map((w) => ({ ...w, config: now.get(w.id)?.config ?? w.config }))
  const included = new Set(saved.map((w) => w.id))
  const others = current.filter((w) => !included.has(w.id)).map((w) => ({ ...w, visible: false }))
  const result = [...arranged, ...others]
  return result.length > limit ? null : result
}
