import { useEffect, type RefObject } from 'react'

function items(root: HTMLElement | null): HTMLElement[] {
  return Array.from(
    root?.querySelectorAll<HTMLElement>(
      '[role="menuitem"]:not([disabled]), [role="menuitemcheckbox"]:not([disabled])',
    ) ?? [],
  )
}

export function useMenuKeyboard(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
) {
  useEffect(() => {
    if (!active) return
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key !== 'ArrowDown' &&
        event.key !== 'ArrowUp' &&
        event.key !== 'Home' &&
        event.key !== 'End'
      ) {
        return
      }
      const nodes = items(ref.current)
      if (nodes.length === 0) return
      event.preventDefault()
      const current = document.activeElement
      const index = nodes.indexOf(current as HTMLElement)
      let next = 0
      if (event.key === 'End') next = nodes.length - 1
      else if (event.key === 'Home') next = 0
      else if (event.key === 'ArrowDown')
        next = index < 0 ? 0 : (index + 1) % nodes.length
      else
        next =
          index < 0
            ? nodes.length - 1
            : (index - 1 + nodes.length) % nodes.length
      nodes[next]?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [active, ref])
}
