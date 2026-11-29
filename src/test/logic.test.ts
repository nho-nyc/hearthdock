import { describe, expect, it } from 'vitest'
import { dockItems, dockMetrics, magnification, newPinId, reorder } from '../features/dock/model'
import { breadcrumbs, displayName } from '../features/files/model'
import { batteryNotice, islandState } from '../features/island/model'
import { move, score, visibleApps } from '../features/launcher/search'
import { readableOn, themeVariables } from '../features/theme/apply'
import { smooth } from '../features/visualizer/draw'
import { monthGrid } from '../features/widgets/calendar'
import { parseTarget, remaining } from '../features/widgets/countdown'
import { applyLayout } from '../features/widgets/layouts'
import { addTask, readTasks } from '../features/widgets/todo'
import type { AppEntry, Pin, Widget } from '../ipc/types'
import { formatBytes, formatDuration, formatHours, percent } from '../lib/format'
import defaults from './default-config.json'

const app = (id: string, name: string, category = 'Other'): AppEntry => ({
  id,
  name,
  category,
  exe: null,
})
const apps = [
  app('np', 'Notepad', 'Productivity'),
  app('npp', 'Notepad++'),
  app('vs', 'Visual Studio Code', 'Development'),
  app('cafe', 'Café Player'),
]
const filter = { query: '', category: 'All', favorites: [], recent: [], overrides: {} }
const pins: Pin[] = [
  { id: 'a', kind: 'app', target: 'np', label: 'Notepad' },
  { id: 'b', kind: 'folder', target: 'C:\\x', label: 'x' },
  { id: 'c', kind: 'app', target: 'vs', label: 'Code' },
]

describe('launcher search', () => {
  it('ranks exact, prefix, word, initials and fuzzy matches in that order', () => {
    expect(score('Notepad', 'notepad')).toBeGreaterThan(score('Notepad++', 'notepad'))
    expect(score('Visual Studio Code', 'vsc')).toBeGreaterThan(0)
    expect(score('Visual Studio Code', 'studio')).toBeGreaterThan(score('Notepad', 'tepa'))
    expect(score('Notepad', 'ntpd')).toBeGreaterThan(0)
    expect(score('Notepad', 'zz')).toBe(0)
  })
  it('ignores accents and searches all categories while typing', () => {
    expect(visibleApps(apps, { ...filter, query: 'cafe', category: 'Development' })).toHaveLength(1)
  })
  it('breaks ties with recent use', () => {
    const two = [app('1', 'Tool A'), app('2', 'Tool B')]
    expect(visibleApps(two, { ...filter, query: 'tool', recent: ['2'] })[0]!.id).toBe('2')
  })
  it('keeps the saved order for favorites and skips uninstalled apps', () => {
    const shown = visibleApps(apps, {
      ...filter,
      category: 'Favorites',
      favorites: ['vs', 'gone', 'np'],
    })
    expect(shown.map((a) => a.id)).toEqual(['vs', 'np'])
  })
  it('applies category overrides', () => {
    const shown = visibleApps(apps, {
      ...filter,
      category: 'Games',
      overrides: { np: 'Games' },
    })
    expect(shown.map((a) => a.id)).toEqual(['np'])
  })
  it('stays inside the list when moving', () => {
    expect(move(0, 'ArrowUp', 5, 12)).toBe(0)
    expect(move(3, 'ArrowDown', 5, 12)).toBe(8)
    expect(move(8, 'ArrowDown', 5, 12)).toBe(11)
    expect(move(4, 'ArrowRight', 1, 12)).toBe(4)
    expect(move(4, 'End', 5, 0)).toBe(0)
  })
  it('searches 3,000 apps quickly enough to type', () => {
    const many = Array.from({ length: 3000 }, (_, i) => app(`${i}`, `Application number ${i}`))
    const start = performance.now()
    visibleApps(many, { ...filter, query: 'appl 29' })
    // A generous ceiling that only catches accidental quadratic work.
    expect(performance.now() - start).toBeLessThan(500)
  })
})

describe('dock', () => {
  const running = [
    { appId: 'np', title: 'a', windows: 2 },
    { appId: 'cafe', title: 'b', windows: 1 },
    { appId: null, title: 'unknown', windows: 1 },
  ]
  it('marks pinned apps as running and appends unpinned ones', () => {
    const items = dockItems(pins, running, apps, true)
    expect(items.map((i) => [i.label, i.running])).toEqual([
      ['Notepad', true],
      ['x', false],
      ['Code', false],
      ['Café Player', true],
    ])
    expect(items[0]!.windows).toBe(2)
    expect(dockItems(pins, running, apps, false)).toHaveLength(3)
  })
  it('reorders without mutating', () => {
    expect(reorder(pins, 'c', 'a').map((p) => p.id)).toEqual(['c', 'a', 'b'])
    expect(reorder(pins, 'a', 'c').map((p) => p.id)).toEqual(['b', 'c', 'a'])
    expect(reorder(pins, 'zz', 'a')).toBe(pins)
    expect(pins[0]!.id).toBe('a')
  })
  it('magnifies most under the pointer', () => {
    expect(magnification(0, 100, 1.5)).toBeCloseTo(1.5)
    expect(magnification(50, 100, 1.5)).toBeLessThan(1.5)
    expect(magnification(100, 100, 1.5)).toBe(1)
  })
  it('sizes the window from its content and makes valid ids', () => {
    expect(dockMetrics(5, 48, 8).length).toBeGreaterThan(dockMetrics(2, 48, 8).length)
    expect(newPinId()).toMatch(/^[A-Za-z0-9-]{1,64}$/)
  })
})

describe('activity pill', () => {
  const base = { expanded: false, notice: null, activity: null, playing: false }
  it('follows the state priority', () => {
    const activity = { kind: 'focus' as const, endsAt: 1 }
    const notice = { id: 1, title: 't', detail: '' }
    expect(islandState(base)).toBe('idle')
    expect(islandState({ ...base, playing: true })).toBe('media')
    expect(islandState({ ...base, playing: true, activity })).toBe('focus')
    expect(islandState({ ...base, activity, notice })).toBe('notification')
    expect(islandState({ ...base, activity, notice, expanded: true })).toBe('expanded')
  })
  it('announces only meaningful battery changes', () => {
    const at = (percent: number, onAc = false) => ({ percent, onAc })
    expect(batteryNotice(null, at(5))).toBeNull()
    expect(batteryNotice(at(21), at(20))).toBe('Battery low')
    expect(batteryNotice(at(20), at(19))).toBeNull()
    expect(batteryNotice(at(50), at(50, true))).toBe('Charger connected')
  })
})

describe('widgets', () => {
  it('builds a six-week month grid with the chosen week start', () => {
    const grid = monthGrid(2026, 10, 1)
    expect(grid).toHaveLength(42)
    expect(grid[0]!.date.getDay()).toBe(1)
    expect(grid.filter((d) => d.inMonth)).toHaveLength(30)
  })
  it('counts down and stops at zero', () => {
    expect(remaining(90_061_000, 0)).toMatchObject({ days: 1, hours: 1, minutes: 1, seconds: 1 })
    expect(remaining(0, 5000).done).toBe(true)
    expect(parseTarget('nonsense')).toBeNull()
    expect(parseTarget(42)).toBeNull()
  })
  it('rejects malformed stored tasks and blank new ones', () => {
    expect(readTasks('x')).toEqual([])
    expect(readTasks([null, { id: 1 }, { id: 'a', text: 'ok', done: false }])).toHaveLength(1)
    expect(addTask([], '   ', 'id')).toEqual([])
    expect(addTask([], ' milk ', 'id')[0]!.text).toBe('milk')
  })
})

describe('saved layouts', () => {
  const widget = (id: string, x: number, text: string) => ({
    ...(defaults.widgets.instances[0] as unknown as Widget),
    id,
    x,
    config: { text },
  })
  it('restores positions but never rolls back or deletes content', () => {
    const result = applyLayout(
      [widget('a', 500, 'new words'), widget('b', 9, 'added later')],
      [widget('a', 10, 'old words')],
      12,
    )!
    expect(result[0]).toMatchObject({ id: 'a', x: 10, config: { text: 'new words' } })
    expect(result[1]).toMatchObject({ id: 'b', visible: false, config: { text: 'added later' } })
  })
  it('refuses instead of truncating when over the limit', () => {
    expect(applyLayout([widget('b', 0, '')], [widget('a', 0, '')], 1)).toBeNull()
  })
})

describe('formatting, themes and files', () => {
  it('formats sizes and durations', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatDuration(59.2)).toBe('1:00')
    expect(formatDuration(3661)).toBe('1:01:01')
    expect(percent(1, 0)).toBe(0)
    expect(formatHours(12_000)).toBe('3 h 20 min')
  })
  it('chooses readable text on accents and honours a custom one', () => {
    expect(readableOn('#ffffff')).toBe('#111014')
    expect(readableOn('#101040')).toBe('#ffffff')
    const vars = themeVariables({ ...defaults.appearance, mode: 'dark', accent: '#112233' }, true)
    expect(vars['--accent-rgb']).toBe('17 34 51')
  })
  it('keeps visualizer values in range', () => {
    expect(smooth([], [2, -1], 0.5, 3).every((v) => v >= 0 && v <= 1)).toBe(true)
  })
  it('builds Windows breadcrumbs, including at a drive root', () => {
    expect(breadcrumbs('C:\\Users\\a\\Documents', 'C:\\Users\\a\\Documents\\w\\z')).toEqual([
      { name: 'Documents', path: 'C:\\Users\\a\\Documents' },
      { name: 'w', path: 'C:\\Users\\a\\Documents\\w' },
      { name: 'z', path: 'C:\\Users\\a\\Documents\\w\\z' },
    ])
    expect(breadcrumbs('D:\\', 'D:\\a')[1]!.path).toBe('D:\\a')
    expect(displayName('report.LNK', true)).toBe('report')
  })
})
