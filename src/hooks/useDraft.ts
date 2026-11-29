import { useEffect, useRef, useState } from 'react'

/**
 * Local text that is saved after a pause in typing. While an edit is pending the
 * input is never overwritten; otherwise changes made elsewhere are adopted.
 */
export function useDraft(stored: string, commit: (value: string) => void, delayMs = 500) {
  const [state, setState] = useState({ seen: stored, text: stored, dirty: false })
  // Adjusting state during render is React's recommended way to follow a prop.
  if (stored !== state.seen) {
    setState({ seen: stored, text: state.dirty ? state.text : stored, dirty: state.dirty })
  }
  const latestCommit = useRef(commit)
  useEffect(() => {
    latestCommit.current = commit
  })
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; value: string } | null>(null)

  const flush = useRef(() => {
    const edit = pending.current
    if (!edit) return
    clearTimeout(edit.timer)
    pending.current = null
    setState((s) => ({ ...s, dirty: false }))
    latestCommit.current(edit.value)
  }).current

  const change = (value: string) => {
    if (pending.current) clearTimeout(pending.current.timer)
    pending.current = { value, timer: setTimeout(flush, delayMs) }
    setState((s) => ({ ...s, text: value, dirty: true }))
  }
  // Do not lose the last keystrokes if the widget closes.
  useEffect(() => flush, [flush])

  return { text: state.text, change, flush }
}
