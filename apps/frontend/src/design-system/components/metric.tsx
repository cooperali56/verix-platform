import type { ReactNode } from 'react'

import { Skeleton } from './skeleton'
import styles from './metric.module.css'

export type MetricProps = {
  label: string
  value: ReactNode
  hint?: ReactNode
  loading?: boolean
  className?: string
}

export function Metric({
  label,
  value,
  hint,
  loading = false,
  className,
}: MetricProps) {
  return (
    <div className={[styles.metric, className].filter(Boolean).join(' ')}>
      <p className={styles.label}>{label}</p>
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
