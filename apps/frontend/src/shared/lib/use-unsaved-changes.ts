import { useEffect } from 'react'
import { useBlocker } from 'react-router-dom'

/**
 * Warns before leaving a dirty form. Covers full-page unloads and in-app
 * pathname/search changes; the caller owns the dirty flag.
 */
export function useUnsavedChanges(dirty: boolean) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  )

  useEffect(() => {
    if (!dirty) return
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    if (window.confirm('存在未保存的修改，确定离开当前页面？')) {
      blocker.proceed()
    } else {
      blocker.reset()
    }
  }, [blocker])
}
