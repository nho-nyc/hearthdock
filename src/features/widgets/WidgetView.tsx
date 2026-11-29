import { useState } from 'react'
import { ContextMenu, type MenuState } from '../../components/ContextMenu'
import { ErrorBoundary } from '../../components/ErrorBoundary'
import { Glyph } from '../../components/Glyph'
import { currentWindow } from '../../ipc/api'
import { api } from '../../ipc/api'
import type { Widget } from '../../ipc/types'
import { applyConfig, useConfig } from '../../stores/config'
import { widgetDefinition } from './registry'
import './widgets.css'

export function WidgetFrame({ widget }: { widget: Widget }) {
  const [menu, setMenu] = useState<MenuState | null>(null)
  const definition = widgetDefinition(widget.kind)
  if (!definition) return <p className="empty solid">Unknown widget type.</p>
  const Body = definition.component
  const update = (patch: Partial<Widget>) => void applyConfig(api.updateWidget(widget.id, patch))

  const showMenu = (x: number, y: number) =>
    setMenu({
      x,
      y,
      items: [
        {
          label: widget.locked ? 'Unlock position' : 'Lock position',
          run: () => update({ locked: !widget.locked }),
        },
        { label: 'Glass background', run: () => update({ background: 'glass' }) },
        { label: 'Solid background', run: () => update({ background: 'solid' }) },
        { label: 'No background', run: () => update({ background: 'clear' }) },
        'separator',
        { label: 'Hide widget', run: () => update({ visible: false }) },
        { label: 'Widget settings', run: () => void api.showSurface('settings') },
      ],
    })

  return (
    <article className={`widget ${widget.background}`}>
      <header
        {...(widget.locked ? {} : { 'data-tauri-drag-region': true })}
        onContextMenu={(e) => {
          e.preventDefault()
          showMenu(e.clientX, e.clientY)
        }}
      >
        <span {...(widget.locked ? {} : { 'data-tauri-drag-region': true })}>
          {definition.title}
        </span>
        <button
          className="button icon ghost"
          aria-label={`${definition.title} options`}
          onClick={(e) => showMenu(e.clientX, e.clientY)}
        >
          ⋯
        </button>
      </header>
      <div className="widget-body">
        <ErrorBoundary name={`${definition.title} widget`}>
          <Body widget={widget} save={(config) => update({ config })} />
        </ErrorBoundary>
      </div>
      {!widget.locked && (
        <button
          className="resize-grip"
          aria-label="Resize widget"
          onPointerDown={() =>
            void currentWindow().startResizeDragging('SouthEast').catch(console.error)
          }
        >
          <Glyph name="right" />
        </button>
      )}
      {menu && <ContextMenu menu={menu} onClose={() => setMenu(null)} />}
    </article>
  )
}

export function WidgetView({ id }: { id: string }) {
  const { widgets } = useConfig()
  const widget = widgets.instances.find((w) => w.id === id)
  return widget ? <WidgetFrame widget={widget} /> : null
}
