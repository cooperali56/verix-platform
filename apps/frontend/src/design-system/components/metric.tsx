import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Icon } from './icon'

import { Skeleton } from './skeleton'
import styles from './metric.module.css'

export type MetricIconTone = 'neutral' | 'info' | 'accent'

export type MetricProps = {
  label: string
  icon?: LucideIcon
  iconTone?: MetricIconTone
  value: ReactNode
  hint?: ReactNode
  loading?: boolean
  className?: string
}

export function Metric({
  label,
  icon,
  iconTone = 'neutral',
  value,
  hint,
  loading = false,
  className,
}: MetricProps) {
  return (
    <div className={[styles.metric, className].filter(Boolean).join(' ')}>
      <div className={styles.header}>
        {icon ? (
          <span className={styles.icon} data-tone={iconTone} aria-hidden="true">
            <Icon icon={icon} size="sm" />
          </span>
        ) : null}
        <p className={styles.label}>{label}</p>
      </div>
      <div className={styles.value}>
        {loading ? (
          <Skeleton width={64} height={32} className={styles.skeleton} />
        ) : (
          value
        )}
      </div>
      {hint ? <p className={styles.hint}>{hint}</p> : null}
    </div>
  )
}
