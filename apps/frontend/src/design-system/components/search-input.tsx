import { Search, X } from 'lucide-react'
import type { FormEvent } from 'react'

import { Icon } from './icon'
import { Input } from './input'
import styles from './search-input.module.css'

export type SearchInputProps = {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  label: string
  placeholder?: string
  disabled?: boolean
  className?: string
}

export function SearchInput({
  value,
  onChange,
  onSubmit,
  label,
  placeholder = '搜索',
  disabled = false,
  className,
}: SearchInputProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form
      className={[styles.form, className].filter(Boolean).join(' ')}
      role="search"
      onSubmit={handleSubmit}
    >
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        disabled={disabled}
        leadingIcon={Search}
        wrapperClassName={styles.input}
        trailing={
          value ? (
            <button
              type="button"
              className={styles.clear}
              onClick={() => onChange('')}
              aria-label="清除搜索"
              disabled={disabled}
            >
              <Icon icon={X} size="sm" />
            </button>
          ) : undefined
        }
      />
      <button type="submit" className={styles.submit} disabled={disabled}>
        搜索
      </button>
    </form>
  )
}
