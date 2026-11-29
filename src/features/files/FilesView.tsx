import { useCallback, useEffect, useState } from 'react'
import { ContextMenu, type MenuState } from '../../components/ContextMenu'
import { SearchBox } from '../../components/controls'
import { Glyph } from '../../components/Glyph'
import { api } from '../../ipc/api'
import type { FileEntry, Root } from '../../ipc/types'
import { formatBytes } from '../../lib/format'
import { applyConfig } from '../../stores/config'
import { notifyError } from '../../stores/toasts'
import { breadcrumbs, displayName, isImageName } from './model'
import './files.css'

const RECENT = 'recent'
type Location = { root: string; path: string } | typeof RECENT

export function FilesView() {
  const [roots, setRoots] = useState<Root[]>([])
  const [location, setLocation] = useState<Location>(RECENT)
  const [query, setQuery] = useState('')
  const [entries, setEntries] = useState<FileEntry[]>([])
  const [status, setStatus] = useState('Loading…')
  const [selected, setSelected] = useState<FileEntry | null>(null)
  const [preview, setPreview] = useState<{ path: string; text: string | null } | null>(null)
  const [menu, setMenu] = useState<MenuState | null>(null)

  useEffect(() => {
    api.fileRoots().then(setRoots).catch(notifyError)
  }, [])

  useEffect(() => {
    let stale = false
    const searching = query.trim().length >= 2
    const timer = setTimeout(
      () => {
        const request = searching
          ? api.searchFiles(query).then((r) => ({
              list: r.entries,
              note: r.truncated
                ? 'Showing the first matches. Refine the search for more.'
                : r.entries.length
                  ? ''
                  : 'No files match.',
            }))
          : (location === RECENT ? api.recentFiles() : api.listFolder(location.path)).then(
              (list) => ({
                list,
                note: list.length
                  ? ''
                  : location === RECENT
                    ? 'No recent items.'
                    : 'This folder is empty.',
              }),
            )
        request
          .then(({ list, note }) => {
            if (stale) return
            setEntries(list)
            setStatus(note)
            setSelected(null)
          })
          .catch((e) => {
            if (stale) return
            setEntries([])
            setStatus(String(e))
          })
      },
      searching ? 250 : 0,
    )
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [location, query])

  const selectedPath = selected && !selected.isDir ? selected.path : null
  useEffect(() => {
    if (!selectedPath) return
    let stale = false
    api
      .previewFile(selectedPath)
      .then((text) => !stale && setPreview({ path: selectedPath, text }))
      .catch(() => !stale && setPreview({ path: selectedPath, text: null }))
    return () => {
      stale = true
    }
  }, [selectedPath])

  const open = useCallback(
    (entry: FileEntry) => {
      if (entry.isDir) {
        const root = roots.find((r) => entry.path.startsWith(r.path))
        if (root) {
          setQuery('')
          setLocation({ root: root.path, path: entry.path })
        }
      } else {
        api.openFile(entry.path).catch(notifyError)
      }
    },
    [roots],
  )

  const reveal = (entry: FileEntry) => void api.revealFile(entry.path).catch(notifyError)
  const crumbs = location === RECENT ? [] : breadcrumbs(location.root, location.path)
  const previewText = preview && preview.path === selected?.path ? preview.text : null

  return (
    <div className="window files">
      <nav aria-label="Places">
        <button aria-current={location === RECENT} onClick={() => setLocation(RECENT)}>
          <Glyph name="timer" /> Recent
        </button>
        {roots.map((root) => (
          <button
            key={root.path}
            aria-current={location !== RECENT && location.root === root.path}
            onClick={() => {
              setQuery('')
              setLocation({ root: root.path, path: root.path })
            }}
          >
            <Glyph name="folder" /> {root.name}
          </button>
        ))}
      </nav>
      <main>
        <SearchBox value={query} onChange={setQuery} placeholder="Search your folders by name" />
        <div className="crumbs">
          {query.trim().length < 2 &&
            crumbs.map((c, i) => (
              <button
                key={c.path}
                className="button ghost"
                onClick={() =>
                  location !== RECENT && setLocation({ root: location.root, path: c.path })
                }
              >
                {i > 0 && '› '}
                {c.name}
              </button>
            ))}
        </div>
        <ul>
          {entries.map((entry) => (
            <li key={entry.path}>
              <button
                aria-selected={selected?.path === entry.path}
                onClick={() => setSelected(entry)}
                onDoubleClick={() => open(entry)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    open(entry)
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault()
                  setSelected(entry)
                  setMenu({
                    x: e.clientX,
                    y: e.clientY,
                    items: [
                      { label: 'Open', run: () => open(entry) },
                      ...(location === RECENT && query.trim().length < 2
                        ? []
                        : [
                            { label: 'Show in Explorer', run: () => reveal(entry) },
                            {
                              label: 'Pin to dock',
                              run: () => void applyConfig(api.pinFile(entry.path)),
                            },
                          ]),
                    ],
                  })
                }}
              >
                <Glyph name={entry.isDir ? 'folder' : 'file'} />
                <span className="name">{displayName(entry.name, location === RECENT)}</span>
                <span className="muted small">{entry.isDir ? '' : formatBytes(entry.size)}</span>
                <span className="muted small">
                  {entry.modified ? new Date(entry.modified * 1000).toLocaleDateString() : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {status && <p className="empty">{status}</p>}
      </main>
      <aside aria-label="Details">
        {selected ? (
          <>
            <strong>{displayName(selected.name, location === RECENT)}</strong>
            <p className="muted small path">{selected.path}</p>
            <div className="files-actions">
              <button className="button primary" onClick={() => open(selected)}>
                Open
              </button>
            </div>
            {previewText !== null ? (
              <pre>{previewText}</pre>
            ) : (
              !selected.isDir && (
                <p className="muted small">
                  {isImageName(selected.name)
                    ? 'Image previews are not available yet.'
                    : 'No text preview for this file.'}
                </p>
              )
            )}
          </>
        ) : (
          <p className="muted small">
            Select an item to see details. Hearthdock never renames, moves or deletes files.
          </p>
        )}
      </aside>
      {menu && <ContextMenu menu={menu} onClose={() => setMenu(null)} />}
    </div>
  )
}
