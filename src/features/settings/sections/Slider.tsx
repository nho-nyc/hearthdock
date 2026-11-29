import { useState } from 'react'

/** Shows the value while dragging and saves once, on release. */
export function Slider(props: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  format?: (value: number) => string
  onCommit: (value: number) => void
}) {
  const [draft, setDraft] = useState<number | null>(null)
  const value = draft ?? props.value
  const commit = () => {
    if (draft !== null) props.onCommit(draft)
    setDraft(null)
  }
  return (
    <>
      <input
        type="range"
        aria-label={props.label}
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={value}
        onChange={(e) => setDraft(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      <span className="muted small slider-value">{props.format ? props.format(value) : value}</span>
    </>
  )
}
