import { useState } from 'react'
import { Glyph } from '../../../components/Glyph'
import { useNow } from '../../../hooks/useNow'
import { monthGrid, sameDay } from '../calendar'
import type { WidgetProps } from '../types'

export function CalendarWidget({ widget, save }: WidgetProps) {
  const today = useNow(60_000)
  const [offset, setOffset] = useState(0)
  const weekStart = widget.config.weekStart === 0 ? 0 : 1
  const shown = new Date(today.getFullYear(), today.getMonth() + offset, 1)
  const days = monthGrid(shown.getFullYear(), shown.getMonth(), weekStart)
  return (
    <div className="calendar">
      <header>
        <button
          className="button icon ghost"
          aria-label="Previous month"
          onClick={() => setOffset(offset - 1)}
        >
          <Glyph name="left" />
        </button>
        <button className="button ghost" onClick={() => setOffset(0)}>
          {shown.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </button>
        <button
          className="button icon ghost"
          aria-label="Next month"
          onClick={() => setOffset(offset + 1)}
        >
          <Glyph name="right" />
        </button>
      </header>
      <div className="calendar-grid">
        {days.slice(0, 7).map(({ date }) => (
          <span key={date.getDay()} className="muted small">
            {date.toLocaleDateString(undefined, { weekday: 'narrow' })}
          </span>
        ))}
        {days.map(({ date, inMonth }) => (
          <span
            key={date.toISOString()}
            className={`${inMonth ? '' : 'outside'} ${sameDay(date, today) ? 'today' : ''}`}
          >
            {date.getDate()}
          </span>
        ))}
      </div>
      <div className="widget-options">
        <button
          className="button ghost"
          onClick={() => save({ ...widget.config, weekStart: weekStart === 1 ? 0 : 1 })}
        >
          Week starts {weekStart === 1 ? 'Monday' : 'Sunday'}
        </button>
      </div>
    </div>
  )
}
