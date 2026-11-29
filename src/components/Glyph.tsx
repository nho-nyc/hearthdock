// A small original line-icon set, so no icon dependency is needed.
const PATHS = {
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M16 16l4 4',
  close: 'M6 6l12 12M18 6L6 18',
  folder: 'M3 7h6l2 2h10v10H3z',
  file: 'M6 3h8l4 4v14H6zM14 3v5h4',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  next: 'M6 5l9 7-9 7zM18 5v14',
  previous: 'M18 5l-9 7 9 7zM6 5v14',
  speaker: 'M4 10h4l5-4v12l-5-4H4zM17 9a4 4 0 0 1 0 6',
  muted: 'M4 10h4l5-4v12l-5-4H4zM17 10l4 4M21 10l-4 4',
  wifi: 'M3 9a14 14 0 0 1 18 0M6.500 13a9 9 0 0 1 11 0M12 18h.01',
  offline: 'M3 9a14 14 0 0 1 18 0M4 4l16 16M12 18h.01',
  battery: 'M3 8h15v8H3zM21 11v2',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  star: 'M12 4l2.400 5 5.600.800-4 3.900 1 5.500-5-2.700-5 2.700 1-5.500-4-3.900 5.600-.800z',
  up: 'M6 14l6-6 6 6',
  left: 'M14 6l-6 6 6 6',
  right: 'M10 6l6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  timer: 'M12 7a7 7 0 1 0 0 14a7 7 0 0 0 0-14M12 10v4l2 2M9 3h6',
  moon: 'M19 15A8 8 0 0 1 9 5a8 8 0 1 0 10 10z',
  bell: 'M6 17v-6a6 6 0 0 1 12 0v6l2 1H4zM10 21h4',
} as const

export type GlyphName = keyof typeof PATHS

export function Glyph({ name }: { name: GlyphName }) {
  return (
    <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
