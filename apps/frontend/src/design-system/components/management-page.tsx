import type { ReactNode } from 'react'

import styles from './management-page.module.css'

export type ManagementPageProps = {
  title: string
  description?: string
  actions?: ReactNode
  metrics?: ReactNode
  children: ReactNode
  className?: string
}

export function ManagementPage({
  title,
  description,
  actions,
  metrics,
  children,
  className,
}: ManagementPageProps) {
  return (
    <div className={[styles.page, className].filter(Boolean).join(' ')}>
      <header className={styles.header}>
        <div className={styles.copy}>
          <h1>{title}</h1>
          {description ? <p>{description}</p> : null}
        </div>
        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </header>
      {metrics}
      {children}
    </div>
  )
}
