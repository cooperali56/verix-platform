import { useCallback, useSyncExternalStore } from 'react'

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (listener: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', listener)
      return () => media.removeEventListener('change', listener)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}

export function useLayoutBreakpoint(breakpoint: 'rail' | 'panel'): boolean {
  const width = getComputedStyle(document.documentElement)
    .getPropertyValue(`--breakpoint-workspace-${breakpoint}`)
    .trim()
  return useMediaQuery(`(min-width: ${width})`)
}
