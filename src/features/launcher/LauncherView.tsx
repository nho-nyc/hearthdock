import { useEffect, useRef, useState } from 'react'
import { AppIcon } from '../../components/AppIcon'
import { ContextMenu, type MenuState } from '../../components/ContextMenu'
import { SearchBox } from '../../components/controls'
import { Glyph } from '../../components/Glyph'
import { useApps } from '../../hooks/useApps'
import { api, on } from '../../ipc/api'
import type { AppEntry } from '../../ipc/types'
import { updateConfig, useConfig } from '../../stores/config'
import { notifyError } from '../../stores/toasts'
import { newPinId } from '../dock/model'
import { ALL, CATEGORIES, categoryOf, FAVORITES, move, RECENT, visibleApps } from './search'
import './launcher.css'

const COLUMNS = 5

export function LauncherView() {
  const { launcher, dock } = useConfig()
  const { apps, scanning, error, rescan } = useApps()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(ALL)
  const [selected, setSelected] = useState(0)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)

  const shown = visibleApps(apps, {
    query,
    category,
    favorites: launcher.favorites,
    recent: launcher.recent,
    overrides: launcher.categoryOverrides,
  })
  const columns = launcher.layout === 'grid' ? COLUMNS : 1
  const index = Math.min(selected, Math.max(0, shown.length - 1))

  useEffect(
    () =>
      on('surface-shown', () => {
        setQuery('')
        setSelected(0)
        setCategory(ALL)
        input.current?.focus()
      }),
    [],
  )
  useEffect(() => {
    results.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [index, query, category])

  const launch = (app: AppEntry) => {
    api.launchApp(app.id).then(api.hideWindow).catch(notifyError)
  }

  const openMenu = (app: AppEntry, x: number, y: number) => {
    const favorite = launcher.favorites.includes(app.id)
    const pinned = dock.pins.some((p) => p.kind === 'app' && p.target === app.id)
    const current = categoryOf(app, launcher.categoryOverrides)
    setMenu({
      x,
      y,
      items: [
        { label: 'Open', run: () => launch(app) },
        {
          label: favorite ? 'Remove from favorites' : 'Add to favorites',
          run: () =>
            void updateConfig({
              launcher: {
                favorites: favorite
                  ? launcher.favorites.filter((id) => id !== app.id)
                  : [...launcher.favorites, app.id],
              },
            }),
        },
        {
          label: pinned ? 'Unpin from dock' : 'Pin to dock',
          run: () =>
            void updateConfig({
              dock: {
                pins: pinned
                  ? dock.pins.filter((p) => !(p.kind === 'app' && p.target === app.id))
                  : [
                      ...dock.pins,
                      { id: newPinId(), kind: 'app', target: app.id, label: app.name },
                    ],
              },
            }),
        },
        'separator',
        ...CATEGORIES.filter((c) => c !== current).map((c) => ({
          label: `Move to ${c}`,
          run: () => void updateConfig({ launcher: { categoryOverrides: { [app.id]: c } } }),
        })),
      ],
    })
  }

  const onKey = (e: React.KeyboardEvent) => {
    const app = shown[index]
    if (e.key === 'Escape') {
      if (query) setQuery('')
      else void api.hideWindow()
    } else if (e.key === 'Enter' && app) {
      launch(app)
    } else if (e.key === 'ContextMenu' && app) {
      e.preventDefault()
      openMenu(app, 220, 160)
    } else if (e.key === 'Tab') {
      e.preventDefault()
      const tabs = [ALL, FAVORITES, RECENT, ...CATEGORIES]
      const at = tabs.indexOf(category)
      setCategory(tabs[(at + (e.shiftKey ? -1 : 1) + tabs.length) % tabs.length]!)
      setSelected(0)
    } else if (
      e.key === 'ArrowDown' ||
      e.key === 'ArrowUp' ||
      e.key === 'PageDown' ||
      e.key === 'PageUp' ||
      // Left and right keep editing the text unless there is no query.
      (!query && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key))
    ) {
      e.preventDefault()
      setSelected(move(index, e.key, columns, shown.length))
    }
  }

  return (
    <div className="launcher solid">
      <div className="launcher-head" data-tauri-drag-region>
        <SearchBox
          inputRef={input}
          value={query}
          placeholder="Search applications"
          onChange={(value) => {
            setQuery(value)
            setSelected(0)
          }}
          onKeyDown={onKey}
        />
        <button
          className="button icon ghost"
          aria-label={launcher.layout === 'grid' ? 'Show as list' : 'Show as grid'}
          onClick={() =>
            void updateConfig({
              launcher: { layout: launcher.layout === 'grid' ? 'list' : 'grid' },
            })
          }
        >
          <Glyph name={launcher.layout === 'grid' ? 'list' : 'grid'} />
        </button>
      </div>
      <div className="launcher-body">
        <nav className="launcher-categories" aria-label="Categories">
          {[ALL, FAVORITES, RECENT, ...CATEGORIES].map((c) => (
            <button
              key={c}
              aria-current={!query && c === category}
              onClick={() => {
                setCategory(c)
                setQuery('')
                setSelected(0)
                input.current?.focus()
              }}
            >
              {c}
            </button>
          ))}
        </nav>
        <div
          ref={results}
          className={`launcher-results ${launcher.layout}`}
          role="listbox"
          aria-label="Applications"
        >
          {shown.map((app, i) => (
            <button
              key={app.id}
              role="option"
              aria-selected={i === index}
              title={app.name}
              onPointerMove={() => setSelected(i)}
              onClick={() => launch(app)}
              onContextMenu={(e) => {
                e.preventDefault()
                openMenu(app, e.clientX, e.clientY)
              }}
            >
              <AppIcon
                cacheKey={`app:${app.id}`}
                fetcher={() => api.appIcon(app.id)}
                name={app.name}
                size={launcher.layout === 'grid' ? 46 : 26}
              />
              <span className="name">{app.name}</span>
              {launcher.layout === 'list' && (
                <span className="muted small">{categoryOf(app, launcher.categoryOverrides)}</span>
              )}
            </button>
          ))}
          {shown.length === 0 && (
            <p className="empty">
              {error
                ? `Could not list applications: ${error}`
                : scanning
                  ? 'Looking for installed applications…'
                  : query
                    ? `Nothing matches “${query}”.`
                    : category === FAVORITES
                      ? 'Right-click an application to add it to favorites.'
                      : 'No applications here yet.'}
            </p>
          )}
        </div>
      </div>
      <footer className="launcher-foot muted small">
        <span>
          {shown.length} of {apps.length} · Enter opens · Tab changes category · Esc closes
        </span>
        <button className="button ghost" disabled={scanning} onClick={rescan}>
          {scanning ? 'Scanning…' : 'Rescan'}
        </button>
      </footer>
      {menu && <ContextMenu menu={menu} onClose={() => setMenu(null)} />}
    </div>
  )
}
