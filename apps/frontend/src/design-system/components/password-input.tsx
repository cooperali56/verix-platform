import { Eye, EyeOff } from 'lucide-react'
import { forwardRef, useState } from 'react'

import { Icon } from './icon'
import { Input, type InputProps } from './input'
import styles from './password-input.module.css'

export type PasswordInputProps = Omit<InputProps, 'type' | 'trailing'>

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput(props, ref) {
    const [visible, setVisible] = useState(false)
    const label = visible ? '隐藏密码' : '显示密码'

    return (
      <Input
        {...props}
        ref={ref}
        type={visible ? 'text' : 'password'}
        autoComplete={props.autoComplete ?? 'current-password'}
        trailing={
          <button
            type="button"
            className={styles.reveal}
            onClick={() => setVisible((current) => !current)}
            aria-label={label}
            title={label}
            aria-pressed={visible}
          >
            <Icon icon={visible ? EyeOff : Eye} size="sm" />
          </button>
        }
      />
    )
  },
)
