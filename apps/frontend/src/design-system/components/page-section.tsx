import { useId, type ReactNode } from 'react'

import styles from './page-section.module.css'

export type PageSectionProps = {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  id?: string
}

export function PageSection({
  title,
  description,
  action,
  children,
  className,
  id,
}: PageSectionProps) {
  const generatedId = useId()
  const headingId = `${id ?? generatedId}-title`

  return (
    <section
      id={id}
      className={[styles.section, className].filter(Boolean).join(' ')}
      aria-labelledby={headingId}
    >
      <header className={styles.header}>
        <div className={styles.copy}>
          <h2 id={headingId}>{title}</h2>
          {description ? <p>{description}</p> : null}
        </div>
        {action ? <div className={styles.action}>{action}</div> : null}
      </header>
      <div className={styles.body}>{children}</div>
    </section>
  )
}
