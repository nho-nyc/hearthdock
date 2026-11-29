import { lazy, Suspense, useEffect } from 'react'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Toasts } from './components/Toasts'
import { api } from './ipc/api'
import { useConfig } from './stores/config'
import { useTheme } from './features/theme/apply'

// Each window loads only the code for its own view.
const VIEWS = {
  dock: lazy(() => import('./features/dock/DockView').then((m) => ({ default: m.DockView }))),
  topbar: lazy(() =>
    import('./features/topbar/TopbarView').then((m) => ({ default: m.TopbarView })),
  ),
  island: lazy(() =>
    import('./features/island/IslandView').then((m) => ({ default: m.IslandView })),
  ),
  launcher: lazy(() =>
    import('./features/launcher/LauncherView').then((m) => ({ default: m.LauncherView })),
  ),
  files: lazy(() => import('./features/files/FilesView').then((m) => ({ default: m.FilesView }))),
  settings: lazy(() =>
    import('./features/settings/SettingsView').then((m) => ({ default: m.SettingsView })),
  ),
}
const WidgetView = lazy(() =>
  import('./features/widgets/WidgetView').then((m) => ({ default: m.WidgetView })),
)

/** Runs once the lazy view has rendered, which proves this window works end to end. */
function Ready() {
  useEffect(() => {
    api.frontendReady().catch(console.error)
  }, [])
  return null
}

export function App({ view, id }: { view: string; id: string }) {
  const config = useConfig()
  useTheme(config.appearance)
  const View = VIEWS[view as keyof typeof VIEWS]
  return (
    <ErrorBoundary name={view}>
      <Suspense fallback={null}>
        {view === 'widget' ? <WidgetView id={id} /> : View ? <View /> : null}
        <Ready />
      </Suspense>
      <Toasts />
    </ErrorBoundary>
  )
}
