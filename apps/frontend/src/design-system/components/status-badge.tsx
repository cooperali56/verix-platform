import type { ReactNode } from 'react'

import styles from './status-badge.module.css'

export type StatusTone =
  | 'success'
  | 'failure'
  | 'warning'
  | 'running'
  | 'info'
  | 'intelligence'
  | 'neutral'

export type StatusBadgeProps = {
  tone?: StatusTone
  children: ReactNode
  withDot?: boolean
}

export function StatusBadge({
  tone = 'neutral',
  children,
  withDot = true,
}: StatusBadgeProps) {
  return (
    <span className={styles.badge} data-tone={tone}>
      {withDot ? <span className={styles.dot} aria-hidden="true" /> : null}
      <span>{children}</span>
    </span>
  )
}
