import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export type MenuItem = { label: string; run: () => void; danger?: boolean } | 'separator'
export interface MenuState {
  x: number
  y: number
  items: MenuItem[]
}

export function ContextMenu({ menu, onClose }: { menu: MenuState; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ left: menu.x, top: menu.y })

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const place = () => {
      const { offsetWidth: w, offsetHeight: h } = element
      setPosition({
        left: Math.max(2, Math.min(menu.x, window.innerWidth - w - 2)),
        top: Math.max(2, Math.min(menu.y, window.innerHeight - h - 2)),
      })
    }
    place()
    // Panel windows grow to fit a menu, so place it again after the resize.
    window.addEventListener('resize', place)
    element.querySelector('button')?.focus()
    return () => window.removeEventListener('resize', place)
  }, [menu])

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const buttons = [...(ref.current?.querySelectorAll('button') ?? [])]
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
        const step = e.key === 'ArrowDown' ? 1 : -1
        buttons[(at + step + buttons.length) % buttons.length]?.focus()
      }
    }
    window.addEventListener('pointerdown', outside, true)
    window.addEventListener('keydown', key, true)
    window.addEventListener('blur', onClose)
    return () => {
      window.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('blur', onClose)
    }
  }, [onClose])

  return (
    <div className="menu" role="menu" ref={ref} style={position}>
      {menu.items.map((item, i) =>
        item === 'separator' ? (
          <hr key={i} />
        ) : (
          <button
            key={item.label}
            role="menuitem"
            className={item.danger ? 'danger' : undefined}
            onClick={() => {
              onClose()
              item.run()
            }}
          >
            {item.label}
          </button>
        ),
      )}
    </div>
  )
}
