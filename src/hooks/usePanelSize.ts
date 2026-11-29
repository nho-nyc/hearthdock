import { useLayoutEffect, useRef } from 'react'
import { api } from '../ipc/api'

/** Tell the backend how big this panel window needs to be. Re-sends when `key` changes. */
export function usePanelSize(width: number, height: number, key = '') {
  const last = useRef('')
  useLayoutEffect(() => {
    const next = `${Math.ceil(width)}x${Math.ceil(height)}:${key}`
    if (next === last.current) return
    last.current = next
    api.setPanelSize(Math.ceil(width), Math.ceil(height)).catch(console.error)
  }, [width, height, key])
}
