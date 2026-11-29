import { useEffect, useState } from 'react'
import type { Config } from '../../ipc/types'
import { themeById } from './themes'

export function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

/** Black or white, whichever reads better on the given colour (WCAG luminance). */
export function readableOn(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.179 ? '#111014' : '#ffffff'
}

export function themeVariables(appearance: Config['appearance'], dark: boolean) {
  const theme = themeById(appearance.theme)
  const palette = dark ? theme.dark : theme.light
  // The graphite accent is too pale to see on light surfaces.
  const preset = !dark && theme.id === 'graphite' ? '#4a5260' : theme.accent
  const accent = appearance.accent || preset
  return {
    '--base-rgb': hexToRgb(palette.base).join(' '),
    '--raised-rgb': hexToRgb(palette.raised).join(' '),
    '--accent': accent,
    '--accent-rgb': hexToRgb(accent).join(' '),
    '--on-accent': readableOn(accent),
    '--surface-alpha': String(1 - appearance.transparency),
    '--motion': String(appearance.animation),
  }
}

export function useTheme(appearance: Config['appearance']) {
  const query = '(prefers-color-scheme: dark)'
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.(query).matches ?? true)
  useEffect(() => {
    const media = window.matchMedia?.(query)
    if (!media) return
    const change = () => setSystemDark(media.matches)
    media.addEventListener('change', change)
    return () => media.removeEventListener('change', change)
  }, [])
  const dark = appearance.mode === 'system' ? systemDark : appearance.mode === 'dark'
  useEffect(() => {
    const root = document.documentElement
    root.dataset.mode = dark ? 'dark' : 'light'
    for (const [name, value] of Object.entries(themeVariables(appearance, dark))) {
      root.style.setProperty(name, value)
    }
  }, [appearance, dark])
}
