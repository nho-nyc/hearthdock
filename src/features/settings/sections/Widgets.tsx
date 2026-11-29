import { useState } from 'react'
import { Row, Section, Select, Toggle } from '../../../components/controls'
import { api } from '../../../ipc/api'
import type { Widget } from '../../../ipc/types'
import { applyConfig, updateConfig, useConfig } from '../../../stores/config'
import { notify } from '../../../stores/toasts'
import { applyLayout } from '../../widgets/layouts'
import { widgetDefinition, WIDGETS } from '../../widgets/registry'
import { BACKGROUNDS } from './shared'

const MAX_WIDGETS = 12

export function WidgetSettings() {
  const { widgets } = useConfig()
  const [name, setName] = useState('')
  const update = (id: string, patch: Partial<Widget>) =>
    void applyConfig(api.updateWidget(id, patch))
  const layouts = Object.keys(widgets.layouts)
  return (
    <>
      <Section title="Add a widget">
        {WIDGETS.map((definition) => (
          <Row key={definition.kind} label={definition.title} hint={definition.description}>
            <button
              className="button"
              disabled={widgets.instances.length >= MAX_WIDGETS}
              onClick={() => void applyConfig(api.addWidget(definition.kind))}
            >
              Add
            </button>
          </Row>
        ))}
      </Section>
      <Section title={`On your desktop (${widgets.instances.length} of ${MAX_WIDGETS})`}>
        {widgets.instances.length === 0 && <p className="empty">No widgets yet.</p>}
        {widgets.instances.map((widget) => (
          <Row
            key={widget.id}
            label={widgetDefinition(widget.kind)?.title ?? widget.kind}
            hint={`${widget.width}×${widget.height} at ${widget.x}, ${widget.y}`}
          >
            <Toggle
              label="Visible"
              checked={widget.visible}
              onChange={(visible) => update(widget.id, { visible })}
            />
            <Select
              label="Background"
              value={widget.background}
              options={BACKGROUNDS}
              onChange={(background) => update(widget.id, { background })}
            />
            <button
              className="button ghost"
              onClick={() => update(widget.id, { locked: !widget.locked })}
            >
              {widget.locked ? 'Unlock' : 'Lock'}
            </button>
            <button className="button ghost" onClick={() => update(widget.id, { x: 80, y: 80 })}>
              Bring back
            </button>
            <button
              className="button ghost danger"
              onClick={() => void applyConfig(api.removeWidget(widget.id))}
            >
              Remove
            </button>
          </Row>
        ))}
      </Section>
      <Section title="Saved widget layouts">
        <Row
          label="Save current arrangement"
          hint="Applying a layout moves widgets back. It never deletes or rolls back their content."
        >
          <input
            className="field"
            aria-label="Layout name"
            placeholder="Layout name"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            className="button"
            disabled={!name.trim() || (layouts.length >= 10 && !layouts.includes(name.trim()))}
            onClick={() => {
              void updateConfig({
                widgets: { layouts: { [name.trim()]: widgets.instances } },
              })
              setName('')
            }}
          >
            Save
          </button>
        </Row>
        {layouts.map((layout) => (
          <Row key={layout} label={layout}>
            <button
              className="button"
              onClick={() => {
                const next = applyLayout(widgets.instances, widgets.layouts[layout]!, MAX_WIDGETS)
                if (next) void updateConfig({ widgets: { instances: next } })
                else notify('Remove a widget first: this layout would exceed the limit.')
              }}
            >
              Apply
            </button>
            <button
              className="button ghost danger"
              onClick={() =>
                // `null` removes a key in a JSON merge patch.
                void updateConfig({
                  widgets: { layouts: { [layout]: null as unknown as Widget[] } },
                })
              }
            >
              Delete
            </button>
          </Row>
        ))}
      </Section>
    </>
  )
}
