import type { ReactNode } from 'react'

import styles from './status-badge.module.css'

export type StatusTone =
  | 'success'
  | 'failure'
  | 'warning'
  | 'info'
  | 'running'
  | 'neutral'
  | 'intelligence'

export function StatusBadge({
  tone = 'neutral',
  dot = false,
  children,
  className,
}: {
  tone?: StatusTone
  dot?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={[styles.badge, styles[tone], className]
        .filter(Boolean)
        .join(' ')}
    >
      {dot ? <span className={styles.dot} aria-hidden="true" /> : null}
      {children}
    </span>
  )
}
