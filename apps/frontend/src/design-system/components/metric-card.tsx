import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Metric, type MetricTone } from './metric'
import { Surface } from './surface'
import styles from './metric-card.module.css'

export type MetricCardVariant =
  | 'default'
  | 'primary'
  | 'information'
  | 'success'
  | 'warning'
  | 'danger'
  | 'intelligence'

export type MetricCardProps = {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: LucideIcon
  variant?: MetricCardVariant
  loading?: boolean
  className?: string
}

export function MetricCard({
  label,
  value,
  hint,
  icon,
  variant = 'default',
  loading,
  className,
}: MetricCardProps) {
  const tone: MetricTone = variant === 'default' ? 'default' : variant
  return (
    <Surface
      variant="standard"
      className={[styles.card, className].filter(Boolean).join(' ')}
      data-metric-variant={variant}
    >
      <Metric
        label={label}
        value={value}
        hint={hint}
        icon={icon}
        tone={tone}
        loading={loading}
      />
    </Surface>
  )
}
