import { useId, type ReactNode } from 'react'

import styles from './workspace-hero.module.css'

export type WorkspaceHeroProps = {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  className?: string
}

export function WorkspaceHero({
  eyebrow,
  title,
  description,
  actions,
  className,
}: WorkspaceHeroProps) {
  const headingId = useId()

  return (
    <section
      className={[styles.hero, className].filter(Boolean).join(' ')}
      aria-labelledby={headingId}
    >
      <div className={styles.copy}>
        {eyebrow ? (
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowDot} aria-hidden="true" />
            {eyebrow}
          </p>
        ) : null}
        <h1 id={headingId} className={styles.title}>
          {title}
        </h1>
        {description ? (
          <div className={styles.description}>{description}</div>
        ) : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </section>
  )
}
