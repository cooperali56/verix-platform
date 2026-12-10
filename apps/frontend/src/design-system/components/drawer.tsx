import { useEffect, useId, type ReactNode } from 'react'
import { X } from 'lucide-react'

import { Icon } from './icon'
import styles from './drawer.module.css'

export type DrawerProps = {
  open: boolean
  title: string
  subtitle?: string
  badge?: ReactNode
  leading?: ReactNode
  footer?: ReactNode
  wide?: boolean
  onClose: () => void
  children: ReactNode
}

export function Drawer({
  open,
  title,
  subtitle,
  badge,
  leading,
  footer,
  wide = false,
  onClose,
  children,
}: DrawerProps) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, open])

  if (!open) return null

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <aside
        className={[styles.panel, wide ? styles.wide : '']
          .filter(Boolean)
          .join(' ')}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className={styles.header}>
          {leading}
          <div className={styles.heading}>
            <div className={styles.titleRow}>
              <h2 id={titleId} className={styles.title}>
                {title}
              </h2>
              {badge}
            </div>
            {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="关闭抽屉"
          >
            <Icon icon={X} size="sm" />
          </button>
        </header>

        <div className={styles.body}>{children}</div>

        {footer ? <footer className={styles.footer}>{footer}</footer> : null}
      </aside>
    </>
  )
}
