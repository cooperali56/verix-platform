import { Inbox } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Icon } from './icon'
import styles from './empty-state.module.css'

export type EmptyStateSize = 'default' | 'compact'

export type EmptyStateProps = {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  size?: EmptyStateSize
  className?: string
}

export function EmptyState({
  icon = Inbox,
  title,
  description,
  action,
  size = 'default',
  className,
}: EmptyStateProps) {
  return (
    <div
      className={[styles.empty, styles[size], className]
        .filter(Boolean)
        .join(' ')}
      data-size={size}
      role="status"
    >
      <span className={styles.icon} aria-hidden="true">
        <Icon icon={icon} size={size === 'compact' ? 'sm' : 'lg'} />
      </span>
      <div className={styles.copy}>
        <p className={styles.title}>{title}</p>
        {description ? (
          <p className={styles.description}>{description}</p>
        ) : null}
      </div>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  )
}
