import { Moon, Sun } from 'lucide-react'

import { Icon } from './components/icon'
import { useTheme } from './theme'
import styles from './theme-toggle.module.css'

export type ThemeToggleProps = {
  compact?: boolean
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme()
  const nextLabel = theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'

  return (
    <button
      type="button"
      className={[styles.toggle, compact ? styles.compact : '']
        .filter(Boolean)
        .join(' ')}
      onClick={toggleTheme}
      aria-label={nextLabel}
      title={nextLabel}
    >
      <Icon icon={theme === 'dark' ? Sun : Moon} size="sm" />
      <span className={styles.label}>{theme === 'dark' ? '浅色' : '深色'}</span>
    </button>
  )
}
