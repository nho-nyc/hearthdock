import type { Config, DeepPartial } from '../../ipc/types'

/** Built-in desktop arrangements. They never touch pins, widgets or personal data. */
export const LAYOUT_PRESETS: {
  id: string
  name: string
  hint: string
  patch: DeepPartial<Config>
}[] = [
  {
    id: 'balanced',
    name: 'Balanced',
    hint: 'Bottom dock and activity pill',
    patch: {
      dock: { enabled: true, position: 'bottom', autoHide: false, iconSize: 46 },
      topbar: { enabled: false },
      island: { enabled: true, hideWhenIdle: false },
    },
  },
  {
    id: 'full',
    name: 'Full desk',
    hint: 'Top bar, dock and activity pill',
    patch: {
      dock: { enabled: true, position: 'bottom', autoHide: false, iconSize: 46 },
      topbar: { enabled: true, position: 'top' },
      island: { enabled: true, hideWhenIdle: true },
    },
  },
  {
    id: 'rail',
    name: 'Side rail',
    hint: 'Compact dock on the left',
    patch: {
      dock: { enabled: true, position: 'left', autoHide: false, iconSize: 38 },
      topbar: { enabled: false },
      island: { enabled: true, hideWhenIdle: true },
    },
  },
  {
    id: 'quiet',
    name: 'Quiet',
    hint: 'Only an auto-hiding dock',
    patch: {
      dock: { enabled: true, position: 'bottom', autoHide: true },
      topbar: { enabled: false },
      island: { enabled: false },
    },
  },
]
