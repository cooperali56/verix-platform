import { useEffect } from 'react'

export type ShortcutOptions = {
  ctrlOrMeta?: boolean
  preventDefault?: boolean
}

/**
 * Small document-level shortcut hook for page-owned actions. It intentionally
 * does not create a global command registry; callers own the action lifecycle.
 */
export function useShortcut(
  key: string,
  handler: () => void,
  { ctrlOrMeta = true, preventDefault = true }: ShortcutOptions = {},
) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.isComposing) return
      if (ctrlOrMeta && !(event.metaKey || event.ctrlKey)) return
      if (!ctrlOrMeta && (event.metaKey || event.ctrlKey)) return
      if (event.key.toLowerCase() !== key.toLowerCase()) return
      if (preventDefault) event.preventDefault()
      handler()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [ctrlOrMeta, handler, key, preventDefault])
}
