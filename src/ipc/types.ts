// Mirrors the Rust types. `src/test/schema.test.ts` guards the configuration shape.
export type Edge = 'bottom' | 'top' | 'left' | 'right'
export type Background = 'glass' | 'solid' | 'clear'
export type VisualizerMode = 'bars' | 'wave' | 'circular' | 'minimal' | 'spectrum'
export type WidgetKind =
  | 'clock'
  | 'calendar'
  | 'system'
  | 'battery'
  | 'notes'
  | 'todo'
  | 'countdown'
  | 'media'
  | 'visualizer'

export interface Pin {
  id: string
  kind: 'app' | 'folder' | 'file'
  target: string
  label: string
}

export interface Widget {
  id: string
  kind: WidgetKind
  x: number
  y: number
  width: number
  height: number
  visible: boolean
  locked: boolean
  background: Background
  config: Record<string, unknown>
}

export interface Config {
  version: number
  general: { onboarded: boolean }
  appearance: {
    mode: 'dark' | 'light' | 'system'
    theme: string
    accent: string
    transparency: number
    animation: number
  }
  dock: {
    enabled: boolean
    position: Edge
    iconSize: number
    spacing: number
    magnification: boolean
    magnificationScale: number
    autoHide: boolean
    showRunning: boolean
    style: Background
    monitor: string
    pins: Pin[]
  }
  topbar: {
    enabled: boolean
    position: 'top' | 'bottom'
    showClock: boolean
    showDate: boolean
    showBattery: boolean
    showNetwork: boolean
    showVolume: boolean
    showMedia: boolean
    clock24h: boolean
    monitor: string
  }
  launcher: {
    layout: 'grid' | 'list'
    hotkey: string
    favorites: string[]
    recent: string[]
    categoryOverrides: Record<string, string>
  }
  widgets: { instances: Widget[]; layouts: Record<string, Widget[]> }
  island: {
    enabled: boolean
    showMedia: boolean
    showTimers: boolean
    batteryAlerts: boolean
    hideWhenIdle: boolean
    expandOnHover: boolean
  }
  visualizer: {
    mode: VisualizerMode
    sensitivity: number
    color: string
    barCount: number
    smoothing: number
  }
  performance: {
    monitorIntervalMs: number
    visualizerFps: number
    pauseVisualizerOnBattery: boolean
  }
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends unknown[] ? T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K]
}

export interface AppEntry {
  id: string
  name: string
  category: string
  exe: string | null
}
export interface AppList {
  apps: AppEntry[]
  scanning: boolean
  error: string | null
}
export interface Running {
  appId: string | null
  title: string
  windows: number
}
export interface Snapshot {
  cpu: number
  memoryUsed: number
  memoryTotal: number
  disks: { mount: string; total: number; available: number }[]
  netDown: number
  netUp: number
}
export interface Battery {
  present: boolean
  percent: number | null
  charging: boolean
  onAc: boolean
  secondsRemaining: number | null
}
export interface Volume {
  level: number
  muted: boolean
}
export interface NetworkStatus {
  connectivity: 'internet' | 'limited' | 'offline'
  name: string | null
  wireless: boolean
}
export interface MediaState {
  title: string
  artist: string
  album: string
  playing: boolean
  source: string
  art: string | null
  canNext: boolean
  canPrevious: boolean
}
export interface FileEntry {
  name: string
  path: string
  isDir: boolean
  runnable: boolean
  size: number
  modified: number
}
export interface Root {
  name: string
  path: string
}
export interface AppInfo {
  version: string
  platform: string
  configDir: string
  monitors: string[]
  hotkeyError: string | null
  configWarning: string | null
}
export interface AudioFrame {
  bands: number[]
  wave: number[]
}
