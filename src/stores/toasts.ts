export interface Toast {
  id: number
  message: string
}

let toasts: Toast[] = []
let nextId = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function notify(message: string) {
  const id = ++nextId
  toasts = [...toasts.slice(-2), { id, message }]
  emit()
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id)
    emit()
  }, 5000)
}

export const notifyError = (error: unknown) =>
  notify(error instanceof Error ? error.message : String(error))

export const subscribeToasts = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const getToasts = () => toasts
