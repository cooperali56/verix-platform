import type { ReactNode } from 'react'

import styles from './management-page.module.css'

export type ManagementPageProps = {
  header: ReactNode
  metrics?: ReactNode
  children: ReactNode
  className?: string
}

export function ManagementPage({
  header,
  metrics,
  children,
  className,
}: ManagementPageProps) {
  return (
    <div className={[styles.page, className].filter(Boolean).join(' ')}>
      {header}
      {metrics}
      {children}
    </div>
  )
}
