import { useEffect, type ReactNode } from 'react'

export function Modal(props: {
  title: string
  children: ReactNode
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const { onCancel } = props
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onCancel])
  return (
    <div className="backdrop">
      <div className="modal solid" role="dialog" aria-modal="true" aria-label={props.title}>
        <h2>{props.title}</h2>
        <div className="muted">{props.children}</div>
        <div className="modal-actions">
          <button className="button" autoFocus onClick={onCancel}>
            Cancel
          </button>
          <button
            className={`button ${props.danger ? 'danger' : 'primary'}`}
            onClick={props.onConfirm}
          >
            {props.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
