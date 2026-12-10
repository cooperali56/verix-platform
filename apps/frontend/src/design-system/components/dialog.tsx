import { useEffect, useId, type ReactNode } from 'react'
import { X } from 'lucide-react'

import { Icon } from './icon'
import styles from './dialog.module.css'

export type DialogProps = {
  open: boolean
  title: string
  footer?: ReactNode
  onClose: () => void
  children: ReactNode
}

export function Dialog({
  open,
  title,
  footer,
  onClose,
  children,
}: DialogProps) {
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
    <div
      className={styles.backdrop}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="关闭弹窗"
          >
            <Icon icon={X} size="sm" />
          </button>
        </header>
        <div className={styles.body}>{children}</div>
        {footer ? <footer className={styles.footer}>{footer}</footer> : null}
      </div>
    </div>
  )
}
