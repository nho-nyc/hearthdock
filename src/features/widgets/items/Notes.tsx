import { useEffect, useRef, useState } from 'react'
import type { WidgetProps } from '../types'

const LIMIT = 10_000

export function NotesWidget({ widget, save }: WidgetProps) {
  const [text, setText] = useState(() =>
    typeof widget.config.text === 'string' ? widget.config.text : '',
  )
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; flush: () => void } | null>(null)

  const change = (value: string) => {
    setText(value)
    if (pending.current) clearTimeout(pending.current.timer)
    const flush = () => {
      pending.current = null
      save({ ...widget.config, text: value })
    }
    pending.current = { timer: setTimeout(flush, 500), flush }
  }
  const flushNow = () => {
    if (!pending.current) return
    clearTimeout(pending.current.timer)
    pending.current.flush()
  }
  // Do not lose the last keystrokes if the widget closes.
  useEffect(() => () => pending.current?.flush(), [])

  return (
    <textarea
      className="notes"
      aria-label="Notes"
      placeholder="Write a note…"
      maxLength={LIMIT}
      value={text}
      onChange={(e) => change(e.target.value)}
      onBlur={flushNow}
    />
  )
}
