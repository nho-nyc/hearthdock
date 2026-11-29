import { Glyph } from '../../components/Glyph'
import { useNow } from '../../hooks/useNow'
import { usePanelSize } from '../../hooks/usePanelSize'
import { usePoll } from '../../hooks/usePoll'
import { api } from '../../ipc/api'
import { formatTime } from '../../lib/format'
import { useConfig } from '../../stores/config'
import { notifyError } from '../../stores/toasts'
import { useMedia } from '../media/useMedia'
import { useState } from 'react'
import './topbar.css'

const BAR = 34
const PANEL = 150

export function TopbarView() {
  const { topbar, island, dock } = useConfig()
  const now = useNow(60_000)
  const battery = usePoll(api.battery, 30_000, topbar.showBattery)
  const network = usePoll(api.networkStatus, 10_000, topbar.showNetwork)
  const volume = usePoll(api.volume, 5000, topbar.showVolume)
  const { media } = useMedia(topbar.showMedia)
  const [quick, setQuick] = useState(false)
  const bottom = topbar.position === 'bottom'
  usePanelSize(800, quick ? BAR + PANEL : BAR, topbar.position)

  const changeVolume = (change: { level?: number; muted?: boolean }) => {
    api.setVolume(change).then(volume.refresh).catch(notifyError)
  }

  return (
    <div className={`topbar-stage ${bottom ? 'bottom' : ''}`}>
      <div className="topbar">
        <div className="topbar-side">
          <button className="button ghost" onClick={() => void api.showSurface('launcher')}>
            <Glyph name="grid" /> Apps
          </button>
          {topbar.showMedia && media?.title && (
            <span className="topbar-media muted">
              {media.playing ? '▶' : '❚❚'} {media.title}
              {media.artist && ` · ${media.artist}`}
            </span>
          )}
        </div>
        <div className="topbar-side">
          {topbar.showNetwork && network.data && (
            <button
              className="button ghost"
              aria-label={`Network: ${network.data.connectivity}`}
              title={network.data.name ?? network.data.connectivity}
              onClick={() => void api.openWindowsSettings('network').catch(notifyError)}
            >
              <Glyph name={network.data.connectivity === 'offline' ? 'offline' : 'wifi'} />
              {network.data.connectivity === 'limited' && 'Limited'}
            </button>
          )}
          {topbar.showVolume && volume.data && (
            <span className="topbar-item">
              <Glyph name={volume.data.muted ? 'muted' : 'speaker'} />
              {Math.round(volume.data.level * 100)}%
            </span>
          )}
          {topbar.showBattery && battery.data?.present && (
            <span className="topbar-item">
              <Glyph name={battery.data.charging ? 'bolt' : 'battery'} />
              {battery.data.percent}%
            </span>
          )}
          <button className="button ghost" aria-expanded={quick} onClick={() => setQuick(!quick)}>
            {topbar.showDate &&
              now.toLocaleDateString(undefined, {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
              })}
            {topbar.showClock && <strong>{formatTime(now, topbar.clock24h)}</strong>}
            {!topbar.showDate && !topbar.showClock && 'Quick settings'}
          </button>
        </div>
      </div>
      {quick && (
        <div className="topbar-quick solid">
          {volume.data ? (
            <label>
              <button
                className="button icon ghost"
                aria-label={volume.data.muted ? 'Unmute' : 'Mute'}
                onClick={() => changeVolume({ muted: !volume.data!.muted })}
              >
                <Glyph name={volume.data.muted ? 'muted' : 'speaker'} />
              </button>
              <input
                type="range"
                aria-label="Volume"
                min={0}
                max={100}
                value={Math.round(volume.data.level * 100)}
                onChange={(e) => changeVolume({ level: Number(e.target.value) / 100 })}
              />
            </label>
          ) : (
            <p className="muted small">Volume control is unavailable.</p>
          )}
          <button
            className="button"
            onClick={() => void api.openWindowsSettings('sound').catch(notifyError)}
          >
            Windows sound settings
          </button>
          <button className="button" onClick={() => void api.showSurface('settings')}>
            Hearthdock settings
          </button>
          <p className="muted small">
            Dock {dock.enabled ? 'on' : 'off'} · Activity pill {island.enabled ? 'on' : 'off'}
          </p>
        </div>
      )}
    </div>
  )
}
