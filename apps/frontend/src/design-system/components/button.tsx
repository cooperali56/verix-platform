import type { LucideIcon } from 'lucide-react'
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

import { Icon } from './icon'
import { Spinner } from './spinner'
import styles from './button.module.css'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  leadingIcon?: LucideIcon
  trailingIcon?: LucideIcon
  fullWidth?: boolean
  children?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      leadingIcon,
      trailingIcon,
      fullWidth = false,
      disabled,
      children,
      className,
      type,
      ...props
    },
    ref,
  ) {
    return (
      <button
        {...props}
        ref={ref}
        type={type}
        className={[styles.button, className].filter(Boolean).join(' ')}
        data-variant={variant}
        data-size={size}
        data-full-width={fullWidth || undefined}
        data-loading={loading || undefined}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
      >
        {loading ? (
          <Spinner size="sm" />
        ) : leadingIcon ? (
          <Icon icon={leadingIcon} size="sm" />
        ) : null}
        {children ? <span className={styles.label}>{children}</span> : null}
        {!loading && trailingIcon ? (
          <Icon icon={trailingIcon} size="sm" />
        ) : null}
      </button>
    )
  },
)
