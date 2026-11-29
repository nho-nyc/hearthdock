import { useDraft } from '../../../hooks/useDraft'
import type { WidgetProps } from '../types'

const LIMIT = 10_000

export function NotesWidget({ widget, save }: WidgetProps) {
  const stored = typeof widget.config.text === 'string' ? widget.config.text : ''
  const draft = useDraft(stored, (text) => save({ ...widget.config, text }))
  return (
    <textarea
      className="notes"
      aria-label="Notes"
      placeholder="Write a note…"
      maxLength={LIMIT}
      value={draft.text}
      onChange={(e) => draft.change(e.target.value)}
      onBlur={draft.flush}
    />
  )
}
