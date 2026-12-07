import type { ReactNode } from 'react'

import type { StatusTone } from './status-badge'
import styles from './timeline.module.css'

export type TimelineProps = {
  children: ReactNode
  className?: string
}

export function Timeline({ children, className }: TimelineProps) {
  return (
    <ol className={[styles.timeline, className].filter(Boolean).join(' ')}>
      {children}
    </ol>
  )
}

export type TimelineItemProps = {
  title: ReactNode
  meta?: ReactNode
  children?: ReactNode
  tone?: StatusTone
  className?: string
}

export function TimelineItem({
  title,
  meta,
  children,
  tone = 'neutral',
  className,
}: TimelineItemProps) {
  return (
    <li
      className={[styles.item, className].filter(Boolean).join(' ')}
      data-tone={tone}
    >
      <span className={styles.marker} aria-hidden="true" />
      <div className={styles.content}>
        <div className={styles.header}>
          <span className={styles.title}>{title}</span>
          {meta ? <span className={styles.meta}>{meta}</span> : null}
        </div>
        {children ? <div className={styles.detail}>{children}</div> : null}
      </div>
    </li>
  )
}
