import type { ReactNode } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

import { Button } from './button'
import { Icon } from './icon'
import styles from './error-state.module.css'

export function ErrorState({
  title,
  description,
  requestId,
  onRetry,
  action,
}: {
  title: string
  description?: string
  requestId?: string
  onRetry?: () => void
  action?: ReactNode
}) {
  return (
    <div className={styles.card} role="alert">
      <span className={styles.badge} aria-hidden="true">
        <Icon icon={AlertTriangle} size="md" />
      </span>
      <h2 className={styles.title}>{title}</h2>
      {description ? <p className={styles.desc}>{description}</p> : null}
      {requestId ? <p className={styles.reqId}>请求编号：{requestId}</p> : null}
      <div className={styles.actions}>
        {onRetry ? (
          <Button variant="secondary" leadingIcon={RefreshCw} onClick={onRetry}>
            重新加载
          </Button>
        ) : null}
        {action}
      </div>
    </div>
  )
}
