import type { ReactNode } from 'react'
import { Glyph } from './Glyph'

export function Toggle(props: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      className="toggle"
      aria-label={props.label}
      aria-checked={props.checked}
      disabled={props.disabled}
      onClick={() => props.onChange(!props.checked)}
    />
  )
}

export function Select<V extends string>(props: {
  label: string
  value: V
  options: ReadonlyArray<readonly [V, string]>
  onChange: (value: V) => void
}) {
  return (
    <select
      className="select"
      aria-label={props.label}
      value={props.value}
      onChange={(e) => props.onChange(e.target.value as V)}
    >
      {props.options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  )
}

export function SearchBox(props: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  inputRef?: React.Ref<HTMLInputElement>
  onKeyDown?: (event: React.KeyboardEvent) => void
}) {
  return (
    <label className="search">
      <Glyph name="search" />
      <input
        ref={props.inputRef}
        autoFocus
        spellCheck={false}
        value={props.value}
        placeholder={props.placeholder}
        aria-label={props.placeholder}
        onChange={(e) => props.onChange(e.target.value)}
        onKeyDown={props.onKeyDown}
      />
    </label>
  )
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <h3>{title}</h3>
      <div className="section-body">{children}</div>
    </section>
  )
}

export function Row(props: { label: string; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="row">
      <div className="row-label">
        {props.label}
        {props.hint && <small>{props.hint}</small>}
      </div>
      <div className="row-control">{props.children}</div>
    </div>
  )
}

export function Meter({ value, label }: { value: number; label: string }) {
  return (
    <div className="meter" role="meter" aria-label={label} aria-valuenow={Math.round(value)}>
      <span style={{ width: `${value}%` }} />
    </div>
  )
}
