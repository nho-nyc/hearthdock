import { updateConfig, useConfig } from '../../../stores/config'
import { THEMES } from '../../theme/themes'

export function Themes() {
  const { appearance } = useConfig()
  return (
    <div className="theme-grid">
      {THEMES.map((theme) => (
        <button
          key={theme.id}
          aria-pressed={appearance.theme === theme.id}
          onClick={() => void updateConfig({ appearance: { theme: theme.id, accent: '' } })}
        >
          <span className="swatch" style={{ background: theme.dark.base }}>
            <i style={{ background: theme.dark.raised }} />
            <i style={{ background: theme.accent }} />
            <i style={{ background: theme.light.base }} />
          </span>
          {theme.name}
        </button>
      ))}
    </div>
  )
}
