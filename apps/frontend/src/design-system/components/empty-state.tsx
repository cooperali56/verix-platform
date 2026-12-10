import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

import { Icon } from './icon'
import styles from './empty-state.module.css'

export function EmptyState({
  icon,
  title,
  description,
  action,
  size = 'default',
}: {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  size?: 'default' | 'compact'
}) {
  return (
    <div className={[styles.root, styles[size]].join(' ')}>
      {icon ? (
        <span className={styles.iconWrap} aria-hidden="true">
          <Icon icon={icon} size={size === 'compact' ? 'sm' : 'md'} />
        </span>
      ) : null}
      <div className={styles.copy}>
        <p className={styles.title}>{title}</p>
        {description ? <p className={styles.desc}>{description}</p> : null}
      </div>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  )
}
