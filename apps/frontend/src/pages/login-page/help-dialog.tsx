import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'

import { Button } from '@/design-system'

import styles from './help-dialog.module.css'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export type HelpDialogProps = {
  open: boolean
  onClose: () => void
}

/**
 * Login help is intentionally limited to guidance the platform can honour:
 * accounts and one-time setup credentials are issued by a platform
 * administrator. The page never pretends to offer self-service recovery.
 */
export function HelpDialog({ open, onClose }: HelpDialogProps) {
  const titleId = useId()
  const descriptionId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const previouslyFocused = document.activeElement as HTMLElement | null
    closeRef.current?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE)
      if (!nodes || nodes.length === 0) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (!first || !last) return
      if (nodes.length === 1) {
        event.preventDefault()
        first.focus()
        return
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      // Let the portal unmount before restoring focus; WebKit otherwise moves
      // focus to the body after the last focused dialog node is removed.
      window.setTimeout(() => previouslyFocused?.focus(), 0)
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <p className={styles.eyebrow}>ACCESS SUPPORT / 访问支持</p>
        <h2 id={titleId}>无法登录？</h2>
        <div id={descriptionId} className={styles.copy}>
          <p>
            账号由平台管理员开通和管理。如果忘记密码，或首次登录尚未设置密码，请联系平台管理员获取一次性设置凭据。
          </p>
          <p>
            凭据可在「设置账号密码」页面使用，有效期和传递方式由管理员告知。出于安全考虑，本页面不提供自助找回。
          </p>
        </div>
        <Button
          ref={closeRef}
          variant="secondary"
          size="md"
          fullWidth
          onClick={onClose}
          aria-keyshortcuts="Escape"
        >
          关闭
        </Button>
        <p className={styles.escapeHint}>按 Esc 关闭</p>
      </div>
    </div>,
    document.body,
  )
}
