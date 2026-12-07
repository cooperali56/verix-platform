import type { LucideIcon } from 'lucide-react'
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'

import { Icon } from './icon'
import styles from './input.module.css'

export type InputSize = 'sm' | 'md' | 'lg' | 'xl'

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & {
  size?: InputSize
  invalid?: boolean
  leadingIcon?: LucideIcon
  trailing?: ReactNode
  wrapperClassName?: string
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    size = 'md',
    invalid = false,
    leadingIcon,
    trailing,
    wrapperClassName,
    className,
    'aria-invalid': ariaInvalid,
    ...props
  },
  ref,
) {
  const isInvalid = invalid || ariaInvalid === true || ariaInvalid === 'true'

  return (
    <span
      className={[styles.wrapper, wrapperClassName].filter(Boolean).join(' ')}
      data-size={size}
      data-invalid={isInvalid || undefined}
      data-disabled={props.disabled || undefined}
    >
      {leadingIcon ? (
        <span className={styles.leading} aria-hidden="true">
          <Icon icon={leadingIcon} size="sm" />
        </span>
      ) : null}
      <input
        {...props}
        ref={ref}
        className={[styles.control, className].filter(Boolean).join(' ')}
        aria-invalid={isInvalid || undefined}
        data-leading={leadingIcon ? true : undefined}
        data-trailing={trailing ? true : undefined}
      />
      {trailing ? <span className={styles.trailing}>{trailing}</span> : null}
    </span>
  )
})
