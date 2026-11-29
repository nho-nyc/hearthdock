export interface ThemePreset {
  id: string
  name: string
  accent: string
  dark: { base: string; raised: string }
  light: { base: string; raised: string }
}

// Original palettes. Ids must match the list in `config.rs`.
export const THEMES: ThemePreset[] = [
  {
    id: 'ember',
    name: 'Ember',
    accent: '#ff8a4c',
    dark: { base: '#17141a', raised: '#241f28' },
    light: { base: '#faf5f0', raised: '#ffffff' },
  },
  {
    id: 'tide',
    name: 'Tide',
    accent: '#3fb6d9',
    dark: { base: '#0f171d', raised: '#18242d' },
    light: { base: '#eef6f9', raised: '#ffffff' },
  },
  {
    id: 'moss',
    name: 'Moss',
    accent: '#84bd5f',
    dark: { base: '#121712', raised: '#1d251d' },
    light: { base: '#f2f6ee', raised: '#ffffff' },
  },
  {
    id: 'dusk',
    name: 'Dusk',
    accent: '#a98bff',
    dark: { base: '#131222', raised: '#1f1d34' },
    light: { base: '#f4f2fc', raised: '#ffffff' },
  },
  {
    id: 'graphite',
    name: 'Graphite',
    accent: '#c7ccd4',
    dark: { base: '#131416', raised: '#1e2023' },
    light: { base: '#f3f4f5', raised: '#ffffff' },
  },
]

export const themeById = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0]!
