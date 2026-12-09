import { MoreHorizontal } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { useFocusTrap } from './focus-trap'
import { Icon } from './icon'
import { useMenuKeyboard } from './menu-keyboard'
import styles from './row-action-menu.module.css'

export type RowAction = {
  id: string
  label: string
  onSelect: () => void
  disabled?: boolean
  tone?: 'default' | 'danger'
}

export type RowActionMenuProps = {
  label?: string
  actions: RowAction[]
}

export function RowActionMenu({
  label = '更多操作',
  actions,
}: RowActionMenuProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  useFocusTrap(menuRef, open)
  useMenuKeyboard(menuRef, open)

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    containerRef.current
      ?.querySelector<HTMLElement>('[role="menuitem"]')
      ?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [open])

  if (actions.length === 0) return null

  return (
    <div className={styles.container} ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
      >
        <Icon icon={MoreHorizontal} size="sm" />
      </button>
      {open ? (
        <div
          ref={menuRef}
          className={styles.menu}
          role="menu"
          aria-label={label}
        >
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              role="menuitem"
              className={styles.item}
              data-tone={action.tone}
              disabled={action.disabled}
              onClick={() => {
                setOpen(false)
                action.onSelect()
              }}
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
