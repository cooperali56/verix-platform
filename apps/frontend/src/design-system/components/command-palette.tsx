import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, type LucideIcon } from 'lucide-react'

import { Icon } from './icon'
import styles from './command-palette.module.css'

export type CommandPaletteItem = {
  id: string
  label: string
  group?: string
  to: string
  icon?: LucideIcon
  keywords?: string[]
}

export function CommandPalette({
  open,
  items,
  onSelect,
  onClose,
}: {
  open: boolean
  items: CommandPaletteItem[]
  onSelect: (item: CommandPaletteItem) => void
  onClose: () => void
}) {
  if (!open) return null
  return (
    <CommandPaletteDialog items={items} onSelect={onSelect} onClose={onClose} />
  )
}

function CommandPaletteDialog({
  items,
  onSelect,
  onClose,
}: {
  items: CommandPaletteItem[]
  onSelect: (item: CommandPaletteItem) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return items
    return items.filter((item) => {
      const text = [
        item.label,
        item.group ?? '',
        item.to,
        ...(item.keywords ?? []),
      ]
        .join(' ')
        .toLowerCase()
      return text.includes(term)
    })
  }, [items, query])

  useEffect(() => {
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if (event.key === 'ArrowDown') {
        event.preventDefault()
        setActiveIndex((current) =>
          filtered.length > 0 ? (current + 1) % filtered.length : 0,
        )
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setActiveIndex((current) =>
          filtered.length > 0
            ? (current - 1 + filtered.length) % filtered.length
            : 0,
        )
      } else if (event.key === 'Enter' && filtered[activeIndex]) {
        event.preventDefault()
        onSelect(filtered[activeIndex])
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeIndex, filtered, onClose, onSelect])

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-label="搜索或跳转"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.head}>
          <Icon icon={Search} size="sm" className={styles.searchIcon} />
          <input
            ref={inputRef}
            type="text"
            className={styles.input}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
            placeholder="搜索可访问入口…"
            aria-label="搜索可访问入口"
          />
          <kbd className={styles.kbd}>ESC</kbd>
        </div>

        <div className={styles.list} role="listbox" aria-label="入口列表">
          {filtered.length > 0 ? (
            filtered.map((item, index) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                className={[
                  styles.item,
                  index === activeIndex ? styles.active : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => {
                  onSelect(item)
                  onClose()
                }}
              >
                <span className={styles.itemLeft}>
                  {item.icon ? <Icon icon={item.icon} size="sm" /> : null}
                  <span>{item.label}</span>
                </span>
                {item.group ? (
                  <span className={styles.group}>{item.group}</span>
                ) : null}
              </button>
            ))
          ) : (
            <div className={styles.empty}>无匹配入口</div>
          )}
        </div>
      </div>
    </div>
  )
}
