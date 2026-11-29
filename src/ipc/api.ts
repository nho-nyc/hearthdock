// The only module that talks to the backend.
import { invoke } from '@tauri-apps/api/core'
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow'
import type * as T from './types'

export const api = {
  getConfig: () => invoke<T.Config>('get_config'),
  updateConfig: (patch: T.DeepPartial<T.Config>) => invoke<T.Config>('update_config', { patch }),
  resetConfig: () => invoke<T.Config>('reset_config'),
  exportConfig: () => invoke<boolean>('export_config'),
  importConfig: () => invoke<boolean>('import_config'),
  addWidget: (kind: T.WidgetKind) => invoke<T.Config>('add_widget', { kind }),
  updateWidget: (id: string, patch: Partial<T.Widget>) =>
    invoke<T.Config>('update_widget', { id, patch }),
  removeWidget: (id: string) => invoke<T.Config>('remove_widget', { id }),

  listApps: (refresh = false) => invoke<T.AppList>('list_apps', { refresh }),
  appIcon: (id: string) => invoke<string | null>('app_icon', { id }),
  launchApp: (id: string) => invoke<void>('launch_app', { id }),
  runningApps: () => invoke<T.Running[]>('running_apps'),
  activateApp: (id: string) => invoke<void>('activate_app', { id }),
  pinPath: (folder: boolean) => invoke<T.Config>('pin_path', { folder }),
  pinFile: (path: string) => invoke<T.Config>('pin_file', { path }),
  pinIcon: (pinId: string) => invoke<string | null>('pin_icon', { pinId }),
  openPin: (pinId: string) => invoke<void>('open_pin', { pinId }),

  systemSnapshot: () => invoke<T.Snapshot>('system_snapshot'),
  battery: () => invoke<T.Battery>('battery'),
  volume: () => invoke<T.Volume>('volume'),
  setVolume: (change: { level?: number; muted?: boolean }) => invoke<void>('set_volume', change),
  networkStatus: () => invoke<T.NetworkStatus>('network_status'),
  mediaState: () => invoke<T.MediaState | null>('media_state'),
  mediaControl: (action: 'toggle' | 'next' | 'previous') =>
    invoke<boolean>('media_control', { action }),
  visualizerSubscribe: (active: boolean) => invoke<void>('visualizer_subscribe', { active }),

  fileRoots: () => invoke<T.Root[]>('file_roots'),
  listFolder: (path: string) => invoke<T.FileEntry[]>('list_folder', { path }),
  searchFiles: (query: string) =>
    invoke<{ entries: T.FileEntry[]; truncated: boolean }>('search_files', { query }),
  recentFiles: () => invoke<T.FileEntry[]>('recent_files'),
  previewFile: (path: string) => invoke<string | null>('preview_file', { path }),
  openFile: (path: string) => invoke<void>('open_file', { path }),
  revealFile: (path: string) => invoke<void>('reveal_file', { path }),

  showSurface: (name: 'launcher' | 'settings' | 'files') => invoke<void>('show_surface', { name }),
  hideWindow: () => invoke<void>('hide_window'),
  setPanelSize: (width: number, height: number) =>
    invoke<void>('set_panel_size', { width, height }),
  openWindowsSettings: (page: string) => invoke<void>('open_windows_settings', { page }),
  appInfo: () => invoke<T.AppInfo>('app_info'),
  getAutostart: () => invoke<boolean>('get_autostart'),
  setAutostart: (enabled: boolean) => invoke<void>('set_autostart', { enabled }),
  openLogFolder: () => invoke<void>('open_log_folder'),
  frontendReady: () => invoke<void>('frontend_ready'),
  reportError: (message: string) => invoke<void>('report_frontend_error', { message }),
  quit: () => invoke<void>('quit'),
}

/** Subscribe to a backend event; the returned function is safe to call at any time. */
export function on<P>(event: string, handler: (payload: P) => void): () => void {
  let dispose: (() => void) | null = null
  let cancelled = false
  getCurrentWebviewWindow()
    .listen<P>(event, (e) => handler(e.payload))
    .then((unlisten) => {
      if (cancelled) unlisten()
      else dispose = unlisten
    })
    .catch((error) => console.error(`could not listen for ${event}`, error))
  return () => {
    cancelled = true
    dispose?.()
  }
}

export const currentWindow = () => getCurrentWebviewWindow()
