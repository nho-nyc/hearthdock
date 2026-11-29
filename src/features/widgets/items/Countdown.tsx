import { useDraft } from '../../../hooks/useDraft'
import { useNow } from '../../../hooks/useNow'
import { parseTarget, remaining } from '../countdown'
import type { WidgetProps } from '../types'

export function CountdownWidget({ widget, save }: WidgetProps) {
  const now = useNow(1000)
  const title = typeof widget.config.title === 'string' ? widget.config.title : ''
  const name = useDraft(title, (next) => save({ ...widget.config, title: next }))
  const value = typeof widget.config.target === 'string' ? widget.config.target : ''
  const target = parseTarget(value)
  const left = target === null ? null : remaining(target, now.getTime())
  return (
    <div className="countdown">
      <input
        className="title"
        aria-label="Countdown name"
        placeholder="Countdown name"
        maxLength={60}
        value={name.text}
        onChange={(e) => name.change(e.target.value)}
        onBlur={name.flush}
      />
      {left === null ? (
        <p className="muted">Pick a date and time.</p>
      ) : left.done ? (
        <p className="big">Time’s up</p>
      ) : (
        <p className="big">
          {left.days > 0 && <>{left.days}d </>}
          {String(left.hours).padStart(2, '0')}:{String(left.minutes).padStart(2, '0')}:
          {String(left.seconds).padStart(2, '0')}
        </p>
      )}
      <input
        className="field"
        type="datetime-local"
        aria-label="Target date and time"
        value={value}
        onChange={(e) => save({ ...widget.config, target: e.target.value })}
      />
    </div>
  )
}
