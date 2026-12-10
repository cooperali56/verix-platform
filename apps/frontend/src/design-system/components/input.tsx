import { forwardRef, useId, useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'

import styles from './input.module.css'

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string
  error?: string
  passwordToggle?: boolean
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    error,
    passwordToggle = false,
    type = 'text',
    id,
    className,
    ...props
  },
  ref,
) {
  const autoId = useId()
  const inputId = id ?? autoId
  const errorId = `${inputId}-error`
  const [revealed, setRevealed] = useState(false)
  const resolvedType =
    passwordToggle && type === 'password'
      ? revealed
        ? 'text'
        : 'password'
      : type

  return (
    <div className={[styles.field, className].filter(Boolean).join(' ')}>
      {label ? (
        <label className={styles.label} htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      <div className={styles.controlWrap}>
        <input
          ref={ref}
          id={inputId}
          type={resolvedType}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          className={[
            styles.input,
            error ? styles.invalid : '',
            passwordToggle ? styles.withToggle : '',
          ]
            .filter(Boolean)
            .join(' ')}
          {...props}
        />
        {passwordToggle ? (
          <button
            type="button"
            className={styles.toggleBtn}
            onClick={() => setRevealed((current) => !current)}
            aria-label={revealed ? '隐藏密码' : '显示密码'}
          >
            {revealed ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        ) : null}
      </div>
      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
})
