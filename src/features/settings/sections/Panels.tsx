// Top bar, launcher and notification settings.
import { Row, Section, Select, Toggle } from '../../../components/controls'
import type { AppInfo, Config } from '../../../ipc/types'
import { updateConfig, useConfig } from '../../../stores/config'
import { MonitorSelect } from './Dock'

export function TopbarSettings({ info }: { info: AppInfo | null }) {
  const { topbar } = useConfig()
  const set = (patch: Partial<Config['topbar']>) => void updateConfig({ topbar: patch })
  const items = [
    ['showClock', 'Clock'],
    ['showDate', 'Date'],
    ['clock24h', '24-hour time'],
    ['showMedia', 'Now playing'],
    ['showNetwork', 'Network'],
    ['showVolume', 'Volume'],
    ['showBattery', 'Battery'],
  ] as const
  return (
    <Section title="Top bar">
      <Row
        label="Show top bar"
        hint="It floats above windows and does not reserve screen space, so it can cover title bars."
      >
        <Toggle
          label="Show top bar"
          checked={topbar.enabled}
          onChange={(enabled) => set({ enabled })}
        />
      </Row>
      <Row label="Position">
        <Select
          label="Top bar position"
          value={topbar.position}
          options={[
            ['top', 'Top'],
            ['bottom', 'Bottom'],
          ]}
          onChange={(position) => set({ position })}
        />
      </Row>
      <Row label="Monitor" hint="The activity pill uses this monitor too.">
        <MonitorSelect
          info={info}
          label="Top bar monitor"
          value={topbar.monitor}
          onChange={(monitor) => set({ monitor })}
        />
      </Row>
      {items.map(([key, label]) => (
        <Row key={key} label={label}>
          <Toggle label={label} checked={topbar[key]} onChange={(v) => set({ [key]: v })} />
        </Row>
      ))}
    </Section>
  )
}

export function LauncherSettings({ info }: { info: AppInfo | null }) {
  const { launcher } = useConfig()
  const set = (patch: Partial<Config['launcher']>) => void updateConfig({ launcher: patch })
  return (
    <Section title="Launcher">
      <Row label="Keyboard shortcut" hint={info?.hotkeyError ?? 'Opens the launcher anywhere.'}>
        <Select
          label="Keyboard shortcut"
          value={launcher.hotkey}
          options={[
            ['Alt+Space', 'Alt + Space'],
            ['Ctrl+Alt+Space', 'Ctrl + Alt + Space'],
            ['Ctrl+Shift+Space', 'Ctrl + Shift + Space'],
            ['none', 'No shortcut'],
          ]}
          onChange={(hotkey) => set({ hotkey })}
        />
      </Row>
      <Row label="Layout">
        <Select
          label="Launcher layout"
          value={launcher.layout}
          options={[
            ['grid', 'Grid'],
            ['list', 'List'],
          ]}
          onChange={(layout) => set({ layout })}
        />
      </Row>
      <Row label="Recent applications">
        <button className="button" onClick={() => set({ recent: [] })}>
          Clear
        </button>
      </Row>
    </Section>
  )
}

export function NotificationSettings() {
  const { island } = useConfig()
  const set = (patch: Partial<Config['island']>) => void updateConfig({ island: patch })
  const items = [
    ['enabled', 'Show activity pill'],
    ['expandOnHover', 'Expand on hover'],
    ['hideWhenIdle', 'Shrink to a handle when idle'],
    ['showMedia', 'Show media'],
    ['showTimers', 'Timers, focus sessions and countdowns'],
    ['batteryAlerts', 'Battery and charger notices'],
  ] as const
  return (
    <>
      <Section title="Activity pill">
        {items.map(([key, label]) => (
          <Row key={key} label={label}>
            <Toggle label={label} checked={island[key]} onChange={(v) => set({ [key]: v })} />
          </Row>
        ))}
      </Section>
      <p className="muted small">
        The pill shows Hearthdock’s own notices. It does not read notifications from other apps:
        Windows only allows that for packaged apps with the user’s permission.
      </p>
    </>
  )
}
