import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Metric, type MetricIconTone } from './metric'
import { Surface } from './surface'
import styles from './metric-card.module.css'

export type MetricCardProps = {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: LucideIcon
  iconTone?: MetricIconTone
  loading?: boolean
}

export function MetricCard({
  label,
  value,
  hint,
  icon,
  iconTone,
  loading,
}: MetricCardProps) {
  return (
    <Surface variant="standard" className={styles.card}>
      <Metric
        label={label}
        value={value}
        hint={hint}
        icon={icon}
        iconTone={iconTone}
        loading={loading}
      />
    </Surface>
  )
}
