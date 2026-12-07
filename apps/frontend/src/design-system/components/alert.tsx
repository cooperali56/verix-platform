import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'

import { Icon } from './icon'
import styles from './alert.module.css'

export type AlertTone = 'info' | 'success' | 'warning' | 'danger'

const icons = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
} as const

export type AlertProps = {
  tone?: AlertTone
  title: string
  description?: ReactNode
  action?: ReactNode
  className?: string
}

export function Alert({
  tone = 'info',
  title,
  description,
  action,
  className,
}: AlertProps) {
  const role = tone === 'danger' || tone === 'warning' ? 'alert' : 'status'
  return (
    <div
      className={[styles.alert, className].filter(Boolean).join(' ')}
      data-tone={tone}
      role={role}
    >
      <Icon icon={icons[tone]} size="md" className={styles.icon} />
      <div className={styles.copy}>
        <p className={styles.title}>{title}</p>
        {description ? (
          <div className={styles.description}>{description}</div>
        ) : null}
      </div>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  )
}
