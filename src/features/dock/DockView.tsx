import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AppIcon } from '../../components/AppIcon'
import { ContextMenu, type MenuItem, type MenuState } from '../../components/ContextMenu'
import { Glyph } from '../../components/Glyph'
import { useApps } from '../../hooks/useApps'
import { usePanelSize } from '../../hooks/usePanelSize'
import { usePoll } from '../../hooks/usePoll'
import { api } from '../../ipc/api'
import { applyConfig, updateConfig, useConfig } from '../../stores/config'
import { notifyError } from '../../stores/toasts'
import { dockItems, dockMetrics, magnification, newPinId, reorder, type DockItem } from './model'
import './dock.css'

const MENU = { width: 220, height: 230 }
const PEEK = 5

export function DockView() {
  const { dock } = useConfig()
  const { apps } = useApps()
  const running = usePoll(api.runningApps, 2500)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [pointer, setPointer] = useState<number | null>(null)
  const [hovered, setHovered] = useState(false)
  const [label, setLabel] = useState<string | null>(null)
  const dragged = useRef<string | null>(null)
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const items = dockItems(dock.pins, running.data ?? [], apps, dock.showRunning)
  const vertical = dock.position === 'left' || dock.position === 'right'
  const metrics = dockMetrics(items.length, dock.iconSize, dock.spacing)
  const scale = dock.magnification ? dock.magnificationScale : 1
  const collapsed = dock.autoHide && !hovered && !menu

  // The window only grows while it is being used, so it blocks as little as possible.
  const active = hovered || menu !== null
  const grow = active ? Math.ceil(dock.iconSize * (scale - 1)) : 0
  let thickness = metrics.thickness + grow + (active ? (vertical ? 170 : 30) : 0)
  let length = metrics.length + grow * 2 + (active && !vertical ? 80 : 0)
  if (menu) {
    thickness = Math.max(thickness, metrics.thickness + (vertical ? MENU.width : MENU.height))
    length = Math.max(length, vertical ? MENU.height : MENU.width)
  }
  if (collapsed) {
    thickness = PEEK
    length = metrics.length
  }
  usePanelSize(vertical ? thickness : length, vertical ? length : thickness, dock.position)

  const enter = () => {
    clearTimeout(leaveTimer.current)
    setHovered(true)
  }
  const leave = () => {
    setPointer(null)
    setLabel(null)
    leaveTimer.current = setTimeout(() => setHovered(false), dock.autoHide ? 450 : 150)
  }

  const open = (item: DockItem) => {
    const request = item.appId ? api.activateApp(item.appId) : api.openPin(item.pinId!)
    request.then(() => setTimeout(running.refresh, 800)).catch(notifyError)
  }

  const itemMenu = (item: DockItem): MenuItem[] => {
    const entries: MenuItem[] = [
      { label: item.running ? 'Switch to window' : 'Open', run: () => open(item) },
    ]
    if (item.appId && item.running) {
      const id = item.appId
      entries.push({
        label: 'Open new window',
        run: () => void api.launchApp(id).catch(notifyError),
      })
    }
    if (item.pinId) {
      const pinId = item.pinId
      entries.push({
        label: 'Unpin from dock',
        run: () => void updateConfig({ dock: { pins: dock.pins.filter((p) => p.id !== pinId) } }),
      })
    } else if (item.appId) {
      const pin = { id: newPinId(), kind: 'app' as const, target: item.appId, label: item.label }
      entries.push({
        label: 'Keep in dock',
        run: () => void updateConfig({ dock: { pins: [...dock.pins, pin] } }),
      })
    }
    return entries
  }

  const dockMenu: MenuItem[] = [
    { label: 'Pin a folder…', run: () => void applyConfig(api.pinPath(true)) },
    { label: 'Pin a file or shortcut…', run: () => void applyConfig(api.pinPath(false)) },
    {
      label: dock.autoHide ? 'Keep dock visible' : 'Hide dock automatically',
      run: () => void updateConfig({ dock: { autoHide: !dock.autoHide } }),
    },
    'separator',
    { label: 'Dock settings', run: () => void api.showSurface('settings') },
    { label: 'Quit Hearthdock', run: () => void api.quit(), danger: true },
  ]

  const slot = (
    key: string,
    name: string,
    content: ReactNode,
    onClick: () => void,
    extra: { item?: DockItem } = {},
  ) => {
    const { item } = extra
    return (
      <button
        key={key}
        className="dock-item"
        aria-label={item?.running ? `${name} (running)` : name}
        style={{ width: dock.iconSize, height: dock.iconSize }}
        draggable={Boolean(item?.pinId)}
        onDragStart={(e) => {
          dragged.current = item?.pinId ?? null
          e.dataTransfer.setData('text/plain', key)
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragOver={(e) => item?.pinId && dragged.current && e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          if (dragged.current && item?.pinId) {
            const pins = reorder(dock.pins, dragged.current, item.pinId)
            if (pins !== dock.pins) void updateConfig({ dock: { pins } })
          }
          dragged.current = null
        }}
        onPointerEnter={() => setLabel(name)}
        onClick={onClick}
        onContextMenu={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setMenu({ x: e.clientX, y: e.clientY, items: item ? itemMenu(item) : dockMenu })
        }}
      >
        <span
          className="dock-lift"
          ref={(element) => {
            if (!element) return
            const box = element.parentElement!.getBoundingClientRect()
            const middle = vertical ? box.top + box.height / 2 : box.left + box.width / 2
            const factor =
              pointer === null
                ? 1
                : magnification(pointer - middle, (dock.iconSize + dock.spacing) * 2.2, scale)
            element.style.transform = `scale(${factor})`
          }}
        >
          {content}
        </span>
        {item?.running && <span className="dock-dot" />}
      </button>
    )
  }

  return (
    <div className={`dock-stage ${dock.position}`} onPointerEnter={enter} onPointerLeave={leave}>
      {collapsed ? (
        <div className="dock-peek" />
      ) : (
        <>
          {active && label && !menu && <div className="dock-tooltip solid">{label}</div>}
          <nav
            className={`dock ${dock.style} ${vertical ? 'vertical' : ''}`}
            aria-label="Dock"
            style={{ gap: dock.spacing, '--dock-icon': `${dock.iconSize}px` } as CSSProperties}
            onPointerMove={(e) => setPointer(vertical ? e.clientY : e.clientX)}
            onContextMenu={(e) => {
              e.preventDefault()
              setMenu({ x: e.clientX, y: e.clientY, items: dockMenu })
            }}
          >
            {slot('launcher', 'Launcher', <Glyph name="grid" />, () => {
              void api.showSurface('launcher')
            })}
            {items.length > 0 && <span className="dock-divider" />}
            {items.map((item) =>
              slot(
                item.key,
                item.label,
                <AppIcon
                  cacheKey={item.appId ? `app:${item.appId}` : `pin:${item.pinId}`}
                  fetcher={() => (item.appId ? api.appIcon(item.appId) : api.pinIcon(item.pinId!))}
                  name={item.label}
                  size={dock.iconSize - 6}
                />,
                () => open(item),
                { item },
              ),
            )}
            <span className="dock-divider" />
            {slot('files', 'Files', <Glyph name="folder" />, () => void api.showSurface('files'))}
            {slot('settings', 'Settings', <Glyph name="gear" />, () => {
              void api.showSurface('settings')
            })}
          </nav>
        </>
      )}
      {menu && <ContextMenu menu={menu} onClose={() => setMenu(null)} />}
    </div>
  )
}
