import type { LabelHTMLAttributes, ReactNode } from 'react'

import styles from './label.module.css'

export type LabelProps = LabelHTMLAttributes<HTMLLabelElement> & {
  required?: boolean
  hint?: string
  children: ReactNode
}

export function Label({
  required,
  hint,
  children,
  className,
  ...props
}: LabelProps) {
  return (
    <label
      {...props}
      className={[styles.label, className].filter(Boolean).join(' ')}
    >
      <span>{children}</span>
      {required ? (
        <span className={styles.required} aria-hidden="true">
          *
        </span>
      ) : null}
      {hint ? <span className={styles.hint}>{hint}</span> : null}
    </label>
  )
}
