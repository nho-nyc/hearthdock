import type { AppEntry } from '../../ipc/types'

export const ALL = 'All'
export const FAVORITES = 'Favorites'
export const RECENT = 'Recent'
export const CATEGORIES = [
  'Productivity',
  'Internet',
  'Development',
  'Creative',
  'Media',
  'Games',
  'System',
  'Other',
]

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** Higher is better; 0 means no match. */
export function score(name: string, query: string): number {
  const target = normalize(name)
  const needle = normalize(query.trim())
  if (!needle) return 1
  if (target === needle) return 1000
  if (target.startsWith(needle)) return 900 - target.length
  const words = target.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  if (words.some((w) => w.startsWith(needle))) return 700 - target.length
  const initials = words.map((w) => w[0]).join('')
  if (initials.startsWith(needle)) return 600 - target.length
  const at = target.indexOf(needle)
  if (at >= 0) return 500 - at - target.length / 100
  // Letters in order, e.g. "ntpd" finds "Notepad". Needs three letters to limit noise.
  if (needle.length < 3 || target[0] !== needle[0]) return 0
  let index = 0
  let gaps = 0
  for (const letter of needle) {
    const found = target.indexOf(letter, index)
    if (found < 0) return 0
    gaps += found - index
    index = found + 1
  }
  return Math.max(1, 200 - gaps)
}

export function categoryOf(app: AppEntry, overrides: Record<string, string>): string {
  return overrides[app.id] ?? app.category
}

export interface Filter {
  query: string
  category: string
  favorites: string[]
  recent: string[]
  overrides: Record<string, string>
}

export function visibleApps(apps: AppEntry[], filter: Filter): AppEntry[] {
  // Typing always searches everything.
  if (filter.query.trim()) {
    const recency = new Map(filter.recent.map((id, i) => [id, filter.recent.length - i]))
    return apps
      .map((app) => ({ app, score: score(app.name, filter.query) }))
      .filter((r) => r.score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          (recency.get(b.app.id) ?? 0) - (recency.get(a.app.id) ?? 0) ||
          a.app.name.localeCompare(b.app.name),
      )
      .map((r) => r.app)
  }
  const byIds = (ids: string[]) => ids.flatMap((id) => apps.find((a) => a.id === id) ?? [])
  if (filter.category === FAVORITES) return byIds(filter.favorites)
  if (filter.category === RECENT) return byIds(filter.recent)
  if (filter.category === ALL) return apps
  return apps.filter((a) => categoryOf(a, filter.overrides) === filter.category)
}

/** Keyboard movement through a grid with `columns` columns (1 for a list). */
export function move(index: number, key: string, columns: number, count: number): number {
  if (count === 0) return 0
  const step: Record<string, number> = {
    ArrowDown: columns,
    ArrowUp: -columns,
    ArrowRight: columns > 1 ? 1 : 0,
    ArrowLeft: columns > 1 ? -1 : 0,
    PageDown: columns * 4,
    PageUp: -columns * 4,
  }
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return Math.min(count - 1, Math.max(0, index + (step[key] ?? 0)))
}
