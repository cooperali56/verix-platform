import { AlertTriangle } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from './button'
import { Icon } from './icon'
import styles from './error-state.module.css'

export type ErrorStateProps = {
  title?: string
  description?: string
  onRetry?: () => void
  retryLabel?: string
  requestId?: string
  action?: ReactNode
  className?: string
}

export function ErrorState({
  title = '加载失败',
  description = '服务暂时不可用，请稍后重试。',
  onRetry,
  retryLabel = '重新加载',
  requestId,
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      className={[styles.error, className].filter(Boolean).join(' ')}
      role="alert"
    >
      <span className={styles.icon} aria-hidden="true">
        <Icon icon={AlertTriangle} size="lg" />
      </span>
      <p className={styles.title}>{title}</p>
      <p className={styles.description}>{description}</p>
      {requestId ? (
        <p className={styles.requestId}>
          请求编号：<code>{requestId}</code>
        </p>
      ) : null}
      {onRetry || action ? (
        <div className={styles.action}>
          {onRetry ? (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              {retryLabel}
            </Button>
          ) : null}
          {action}
        </div>
      ) : null}
    </div>
  )
}
