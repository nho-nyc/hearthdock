import { useEffect, useState } from 'react'
import { api } from '../../ipc/api'
import type { AppInfo } from '../../ipc/types'
import { useConfig } from '../../stores/config'
import { Appearance } from './sections/Appearance'
import { DockSettings } from './sections/Dock'
import { General } from './sections/General'
import { LauncherSettings, NotificationSettings, TopbarSettings } from './sections/Panels'
import { About, PerformanceSettings, StartupSettings } from './sections/System'
import { Themes } from './sections/Themes'
import { WidgetSettings } from './sections/Widgets'
import './settings.css'

export const SECTIONS = [
  'General',
  'Appearance',
  'Themes',
  'Dock',
  'Widgets',
  'Top bar',
  'Launcher',
  'Notifications',
  'Performance',
  'Startup',
  'About',
] as const
type SectionName = (typeof SECTIONS)[number]

export function SettingsView() {
  const config = useConfig()
  const [section, setSection] = useState<SectionName>('General')
  const [info, setInfo] = useState<AppInfo | null>(null)

  // Re-read after a section change or shortcut change so status stays current.
  useEffect(() => {
    const timer = setTimeout(() => void api.appInfo().then(setInfo).catch(console.error), 300)
    return () => clearTimeout(timer)
  }, [section, config.launcher.hotkey])

  const content = {
    General: <General info={info} />,
    Appearance: <Appearance />,
    Themes: <Themes />,
    Dock: <DockSettings info={info} />,
    Widgets: <WidgetSettings />,
    'Top bar': <TopbarSettings info={info} />,
    Launcher: <LauncherSettings info={info} />,
    Notifications: <NotificationSettings />,
    Performance: <PerformanceSettings />,
    Startup: <StartupSettings />,
    About: <About info={info} />,
  }[section]

  return (
    <div className="window settings">
      <nav aria-label="Settings sections">
        <h1>Hearthdock</h1>
        {SECTIONS.map((name) => (
          <button key={name} aria-current={name === section} onClick={() => setSection(name)}>
            {name}
          </button>
        ))}
      </nav>
      <main key={section}>
        <h2>{section}</h2>
        {content}
      </main>
    </div>
  )
}
