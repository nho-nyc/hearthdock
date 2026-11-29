import { Meter } from '../../../components/controls'
import { Glyph } from '../../../components/Glyph'
import { usePoll } from '../../../hooks/usePoll'
import { api } from '../../../ipc/api'
import { formatDuration } from '../../../lib/format'

export function BatteryWidget() {
  const { data, error } = usePoll(api.battery, 15_000)
  if (error) return <p className="empty">Battery information is unavailable.</p>
  if (!data) return <p className="empty">Reading battery…</p>
  if (!data.present) return <p className="empty">This PC has no battery.</p>
  return (
    <div className="battery">
      <strong>
        {data.charging && <Glyph name="bolt" />}
        {data.percent === null ? '—' : `${data.percent}%`}
      </strong>
      <Meter label="Battery charge" value={data.percent ?? 0} />
      <span className="muted small">
        {data.charging
          ? 'Charging'
          : data.onAc
            ? 'Plugged in'
            : data.secondsRemaining
              ? `About ${formatDuration(data.secondsRemaining).replace(/:\d\d$/, '')} h:min left`
              : 'On battery'}
      </span>
    </div>
  )
}
