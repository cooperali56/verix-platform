import { Search, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'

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
  const [focused, setFocused] = useState(false)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form
      className={[styles.form, focused ? styles.focused : '', className]
        .filter(Boolean)
        .join(' ')}
      role="search"
      onSubmit={handleSubmit}
    >
      <Icon icon={Search} size="sm" className={styles.icon} />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        aria-label={label}
        disabled={disabled}
        className={styles.input}
      />
      {value ? (
        <button
          type="button"
          className={styles.clear}
          onClick={() => onChange('')}
          aria-label="清除搜索"
          disabled={disabled}
        >
          <Icon icon={X} size="sm" />
        </button>
      ) : null}
      <button type="submit" className={styles.submit} disabled={disabled}>
        搜索
      </button>
    </form>
  )
}
