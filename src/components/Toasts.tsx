import { useSyncExternalStore } from 'react'
import { getToasts, subscribeToasts } from '../stores/toasts'

export function Toasts() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts)
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          {t.message}
        </div>
      ))}
    </div>
  )
}
