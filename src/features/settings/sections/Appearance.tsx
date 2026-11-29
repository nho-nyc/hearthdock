import { Row, Section, Select, Toggle } from '../../../components/controls'
import { updateConfig, useConfig } from '../../../stores/config'
import { themeById } from '../../theme/themes'
import { Slider } from './Slider'

export function Appearance() {
  const { appearance } = useConfig()
  const set = (patch: Partial<typeof appearance>) => void updateConfig({ appearance: patch })
  return (
    <Section title="Appearance">
      <Row label="Colour mode">
        <Select
          label="Colour mode"
          value={appearance.mode}
          options={[
            ['dark', 'Dark'],
            ['light', 'Light'],
            ['system', 'Match Windows'],
          ]}
          onChange={(mode) => set({ mode })}
        />
      </Row>
      <Row label="Custom accent" hint="Off uses the colour from the theme.">
        <Toggle
          label="Use a custom accent"
          checked={appearance.accent !== ''}
          onChange={(on) => set({ accent: on ? themeById(appearance.theme).accent : '' })}
        />
        {appearance.accent !== '' && (
          <input
            type="color"
            aria-label="Accent colour"
            value={appearance.accent}
            onChange={(e) => set({ accent: e.target.value })}
          />
        )}
      </Row>
      <Row label="Transparency" hint="How much of the desktop shows through panels.">
        <Slider
          label="Transparency"
          value={appearance.transparency}
          min={0}
          max={0.6}
          step={0.02}
          format={(v) => `${Math.round(v * 100)}%`}
          onCommit={(transparency) => set({ transparency })}
        />
      </Row>
      <Row label="Animation intensity" hint="0% turns animations off.">
        <Slider
          label="Animation intensity"
          value={appearance.animation}
          min={0}
          max={1.5}
          step={0.25}
          format={(v) => `${Math.round(v * 100)}%`}
          onCommit={(animation) => set({ animation })}
        />
      </Row>
    </Section>
  )
}
