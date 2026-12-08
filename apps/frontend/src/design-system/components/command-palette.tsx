import type { LucideIcon } from 'lucide-react'
import { Search, X } from 'lucide-react'
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { createPortal } from 'react-dom'

import { Icon } from './icon'
import styles from './command-palette.module.css'

export type CommandPaletteItem = {
  id: string
  label: string
  description?: string
  to: string
  icon?: LucideIcon
  keywords?: string[]
}

export type CommandPaletteProps = {
  open: boolean
  items: readonly CommandPaletteItem[]
  onSelect: (item: CommandPaletteItem) => void
  onClose: () => void
  placeholder?: string
  emptyText?: string
  kicker?: string
}

const FOCUSABLE = 'input:not([disabled]), button:not([disabled]), [href]'

function matches(item: CommandPaletteItem, query: string): boolean {
  if (!query) return true
  const haystack = [
    item.label,
    item.description ?? '',
    item.to,
    ...(item.keywords ?? []),
  ]
    .join(' ')
    .toLocaleLowerCase('zh-CN')
  return haystack.includes(query)
}

/**
 * Local, permission-filtered command palette. It never queries a backend:
 * callers pass the authorized route items they already own. The dialog is
 * mounted only while open, so its query and active row reset naturally.
 */
export function CommandPalette(props: CommandPaletteProps) {
  if (!props.open) return null
  return <CommandPaletteDialog {...props} />
}

function CommandPaletteDialog({
  items,
  onSelect,
  onClose,
  placeholder = '搜索可访问的功能…',
  emptyText = '没有匹配的入口',
  kicker = 'COMMAND / 快速访问',
}: Omit<CommandPaletteProps, 'open'>) {
  const titleId = useId()
  const listId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const optionRefs = useRef<Array<HTMLLIElement | null>>([])
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('zh-CN')
    return normalized
      ? items.filter((item) => matches(item, normalized))
      : items
  }, [items, query])

  const safeIndex =
    filtered.length === 0 ? -1 : Math.min(activeIndex, filtered.length - 1)
  const activeItem = safeIndex >= 0 ? filtered[safeIndex] : undefined
  const activeId =
    activeItem && safeIndex >= 0
      ? `${listId}-option-${activeItem.id}`
      : undefined

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null
    inputRef.current?.focus()

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE)
      if (!nodes || nodes.length === 0) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      window.setTimeout(() => previouslyFocused?.focus(), 0)
    }
  }, [onClose])

  useEffect(() => {
    const active = optionRefs.current[safeIndex]
    if (active && typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ block: 'nearest' })
    }
  }, [safeIndex])

  function select(item: CommandPaletteItem | undefined) {
    if (!item) return
    onSelect(item)
    onClose()
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (filtered.length === 0) return
      setActiveIndex((safeIndex + 1) % filtered.length)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (filtered.length === 0) return
      setActiveIndex((safeIndex - 1 + filtered.length) % filtered.length)
      return
    }
    if (event.key === 'Home') {
      event.preventDefault()
      if (filtered.length > 0) setActiveIndex(0)
      return
    }
    if (event.key === 'End') {
      event.preventDefault()
      if (filtered.length > 0) setActiveIndex(filtered.length - 1)
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      select(activeItem)
    }
  }

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className={styles.header}>
          <div>
            {kicker ? <p className={styles.kicker}>{kicker}</p> : null}
            <h2 id={titleId}>搜索或跳转</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="关闭快速访问"
            title="关闭"
          >
            <Icon icon={X} size="sm" />
          </button>
        </div>

        <div className={styles.searchRow}>
          <Icon icon={Search} size="sm" />
          <input
            ref={inputRef}
            className={styles.input}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            aria-label="搜索可访问的功能"
            placeholder={placeholder}
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={handleInputKeyDown}
          />
          <kbd className={styles.kbd}>Esc</kbd>
        </div>

        {filtered.length > 0 ? (
          <ul
            id={listId}
            role="listbox"
            aria-label="可访问的功能"
            className={styles.list}
          >
            {filtered.map((item, index) => {
              const Glyph = item.icon
              const selected = index === safeIndex
              return (
                <li
                  key={item.id}
                  id={`${listId}-option-${item.id}`}
                  ref={(node) => {
                    optionRefs.current[index] = node
                  }}
                  role="option"
                  aria-selected={selected}
                  className={styles.option}
                  data-active={selected || undefined}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => select(item)}
                >
                  <span className={styles.optionIcon} aria-hidden="true">
                    {Glyph ? <Icon icon={Glyph} size="sm" /> : null}
                  </span>
                  <span className={styles.optionCopy}>
                    <strong>{item.label}</strong>
                    {item.description ? (
                      <small>{item.description}</small>
                    ) : null}
                  </span>
                  <span className={styles.optionPath}>{item.to}</span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className={styles.empty} role="status">
            {emptyText}
          </p>
        )}

        <p className={styles.footer}>
          <span>↑ ↓ 选择</span>
          <span>Enter 打开</span>
          <span>Esc 关闭</span>
        </p>
      </div>
    </div>,
    document.body,
  )
}
