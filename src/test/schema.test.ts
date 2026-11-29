// The fixture is generated and verified by a Rust test, so these keep both sides in step.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { THEMES } from '../features/theme/themes'
import { WIDGETS } from '../features/widgets/registry'
import { LAYOUT_PRESETS } from '../features/settings/presets'
import type { Config } from '../ipc/types'
import defaults from './default-config.json'

const rust = readFileSync('src-tauri/core/src/config.rs', 'utf8')
const rustList = (after: string) => {
  const at = rust.indexOf(after)
  expect(at).toBeGreaterThan(-1)
  const body = rust.slice(at + after.length, rust.indexOf(']', at + after.length))
  return [...body.matchAll(/"([^"]+)"/g)].map((m) => m[1])
}

describe('configuration contract', () => {
  it('has every section the TypeScript type expects', () => {
    const typed: Record<keyof Config, true> = {
      version: true,
      general: true,
      appearance: true,
      dock: true,
      topbar: true,
      launcher: true,
      widgets: true,
      island: true,
      visualizer: true,
      performance: true,
    }
    expect(Object.keys(defaults).sort()).toEqual(Object.keys(typed).sort())
  })
  it('registers exactly the widget kinds the backend accepts', () => {
    expect(WIDGETS.map((w) => w.kind).sort()).toEqual(
      rustList('WIDGET_KINDS: [&str; 9] = [').sort(),
    )
  })
  it('offers exactly the themes the backend accepts', () => {
    expect(THEMES.map((t) => t.id)).toEqual(rustList('one_of(&mut a.theme, &['))
  })
  it('only patches real settings in layout presets', () => {
    for (const preset of LAYOUT_PRESETS) {
      for (const [section, values] of Object.entries(preset.patch)) {
        for (const key of Object.keys(values as object)) {
          expect(defaults[section as keyof typeof defaults]).toHaveProperty(key)
        }
      }
    }
  })
})
