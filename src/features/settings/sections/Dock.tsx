import { Row, Section, Select, Toggle } from '../../../components/controls'
import { Glyph } from '../../../components/Glyph'
import { api } from '../../../ipc/api'
import type { AppInfo, Config } from '../../../ipc/types'
import { applyConfig, updateConfig, useConfig } from '../../../stores/config'
import { BACKGROUNDS } from './shared'
import { Slider } from './Slider'

export function MonitorSelect(props: {
  info: AppInfo | null
  value: string
  label: string
  onChange: (name: string) => void
}) {
  const names = props.info?.monitors ?? []
  const options: [string, string][] = [
    ['', 'Primary monitor'],
    ...names.map((n, i): [string, string] => [n, `Monitor ${i + 1} (${n})`]),
  ]
  if (props.value && !names.includes(props.value)) {
    options.push([props.value, `${props.value} (disconnected)`])
  }
  return (
    <Select label={props.label} value={props.value} options={options} onChange={props.onChange} />
  )
}

export function DockSettings({ info }: { info: AppInfo | null }) {
  const { dock } = useConfig()
  const set = (patch: Partial<Config['dock']>) => void updateConfig({ dock: patch })
  return (
    <>
      <Section title="Dock">
        <Row label="Show dock">
          <Toggle
            label="Show dock"
            checked={dock.enabled}
            onChange={(enabled) => set({ enabled })}
          />
        </Row>
        <Row label="Position">
          <Select
            label="Dock position"
            value={dock.position}
            options={[
              ['bottom', 'Bottom'],
              ['top', 'Top'],
              ['left', 'Left (vertical)'],
              ['right', 'Right (vertical)'],
            ]}
            onChange={(position) => set({ position })}
          />
        </Row>
        <Row label="Monitor">
          <MonitorSelect
            info={info}
            label="Dock monitor"
            value={dock.monitor}
            onChange={(monitor) => set({ monitor })}
          />
        </Row>
        <Row label="Style">
          <Select
            label="Dock style"
            value={dock.style}
            options={BACKGROUNDS}
            onChange={(style) => set({ style })}
          />
        </Row>
        <Row label="Icon size">
          <Slider
            label="Icon size"
            value={dock.iconSize}
            min={28}
            max={80}
            format={(v) => `${v} px`}
            onCommit={(iconSize) => set({ iconSize })}
          />
        </Row>
        <Row label="Spacing">
          <Slider
            label="Spacing"
            value={dock.spacing}
            min={0}
            max={24}
            format={(v) => `${v} px`}
            onCommit={(spacing) => set({ spacing })}
          />
        </Row>
        <Row label="Magnification">
          <Toggle
            label="Magnification"
            checked={dock.magnification}
            onChange={(magnification) => set({ magnification })}
          />
          {dock.magnification && (
            <Slider
              label="Magnification amount"
              value={dock.magnificationScale}
              min={1}
              max={1.8}
              step={0.05}
              format={(v) => `${v.toFixed(2)}×`}
              onCommit={(magnificationScale) => set({ magnificationScale })}
            />
          )}
        </Row>
        <Row label="Hide automatically" hint="Leaves a thin handle at the screen edge.">
          <Toggle
            label="Hide automatically"
            checked={dock.autoHide}
            onChange={(autoHide) => set({ autoHide })}
          />
        </Row>
        <Row label="Show running applications">
          <Toggle
            label="Show running applications"
            checked={dock.showRunning}
            onChange={(showRunning) => set({ showRunning })}
          />
        </Row>
      </Section>
      <Section title="Pinned items">
        {dock.pins.map((pin) => (
          <Row
            key={pin.id}
            label={pin.label}
            hint={pin.kind === 'app' ? 'Application' : pin.target}
          >
            <button
              className="button icon ghost"
              aria-label={`Unpin ${pin.label}`}
              onClick={() => set({ pins: dock.pins.filter((p) => p.id !== pin.id) })}
            >
              <Glyph name="close" />
            </button>
          </Row>
        ))}
        <Row label="Add" hint="Pin applications from the launcher’s right-click menu.">
          <button className="button" onClick={() => void api.showSurface('launcher')}>
            Open launcher
          </button>
          <button className="button" onClick={() => void applyConfig(api.pinPath(true))}>
            Folder…
          </button>
          <button className="button" onClick={() => void applyConfig(api.pinPath(false))}>
            File or shortcut…
          </button>
        </Row>
      </Section>
    </>
  )
}
