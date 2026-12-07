import type { ReactNode } from 'react'

import styles from './metric-overview.module.css'

export type MetricOverviewProps = {
  children: ReactNode
  className?: string
}

export function MetricOverview({ children, className }: MetricOverviewProps) {
  return (
    <div
      className={[styles.overview, className].filter(Boolean).join(' ')}
      aria-label="数据概览"
    >
      {children}
    </div>
  )
}
