import {
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react'

import { Label } from './label'
import styles from './form-field.module.css'

type FieldControlProps = {
  id?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
}

export type FormFieldProps = {
  id: string
  label: string
  hint?: string
  error?: string
  extra?: ReactNode
  required?: boolean
  children: ReactElement<FieldControlProps>
  className?: string
}

export function FormField({
  id,
  label,
  hint,
  error,
  extra,
  required,
  children,
  className,
}: FormFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const extraId = extra ? `${id}-extra` : undefined
  const describedBy =
    [hintId, errorId, extraId].filter(Boolean).join(' ') || undefined

  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        'aria-describedby': describedBy,
        'aria-invalid': Boolean(error),
      })
    : children

  return (
    <div className={[styles.field, className].filter(Boolean).join(' ')}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {control}
      {hint && !error ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      {extra ? (
        <div id={extraId} className={styles.extra}>
          {extra}
        </div>
      ) : null}
    </div>
  )
}

export type FormFieldHintProps = { children: ReactNode }
export function FormFieldHint({ children }: FormFieldHintProps) {
  return <p className={styles.hint}>{children}</p>
}
