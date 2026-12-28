import { useEffect, useRef, useState } from 'react'

export interface MenuAction {
  label: string
  description?: string
  onSelect: () => void
  disabled?: boolean
}

export interface MenuButtonProps {
  label: string
  actions: MenuAction[]
  disabled?: boolean
  variant?: 'default' | 'primary'
}

export function MenuButton({ label, actions, disabled = false, variant = 'default' }: MenuButtonProps): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    function onMouseDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const triggerCls = [
    'btn',
    variant === 'primary' ? 'btn--primary' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="menu-btn" ref={wrapRef}>
      <button
        className={triggerCls}
        disabled={disabled}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {label} ▾
      </button>
      {open && (
        <ul
          className="menu-btn__menu"
          role="menu"
        >
          {actions.map((action, i) => (
            <li key={i} role="none">
              <button
                className="menu-btn__item"
                role="menuitem"
                disabled={action.disabled}
                onClick={() => {
                  if (!action.disabled) {
                    setOpen(false)
                    action.onSelect()
                  }
                }}
              >
                <span className="menu-btn__item-label">{action.label}</span>
                {action.description && (
                  <span className="menu-btn__item-desc">{action.description}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
