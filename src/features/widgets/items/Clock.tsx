import { useNow } from '../../../hooks/useNow'
import { formatTime } from '../../../lib/format'
import type { WidgetProps } from '../types'

export function ClockWidget({ widget, save }: WidgetProps) {
  const seconds = widget.config.seconds === true
  const hour24 = widget.config.hour24 !== false
  const now = useNow(seconds ? 1000 : 60_000)
  return (
    <div className="clock">
      <time dateTime={now.toISOString()}>{formatTime(now, hour24, seconds)}</time>
      <span className="muted">
        {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
      </span>
      <div className="widget-options">
        <button
          className="button ghost"
          onClick={() => save({ ...widget.config, hour24: !hour24 })}
        >
          {hour24 ? '24 h' : '12 h'}
        </button>
        <button
          className="button ghost"
          aria-pressed={seconds}
          onClick={() => save({ ...widget.config, seconds: !seconds })}
        >
          Seconds {seconds ? 'on' : 'off'}
        </button>
      </div>
    </div>
  )
}
