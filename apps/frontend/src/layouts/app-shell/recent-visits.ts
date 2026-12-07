import { useEffect, useState } from 'react'

export type RecentVisit = {
  id: string
  label: string
  to: string
  visitedAt: number
}

export const RECENT_VISITS_KEY = 'verix-recent-visits'
export const RECENT_VISITS_EVENT = 'verix:recent-visits'
const MAX_VISITS = 5

function isRecentVisit(value: unknown): value is RecentVisit {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<RecentVisit>
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.label === 'string' &&
    typeof candidate.to === 'string' &&
    typeof candidate.visitedAt === 'number'
  )
}

export function readRecentVisits(): RecentVisit[] {
  try {
    const raw = window.localStorage.getItem(RECENT_VISITS_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed.filter(isRecentVisit).slice(0, MAX_VISITS)
      : []
  } catch {
    return []
  }
}

export function recordRecentVisit(visit: Omit<RecentVisit, 'visitedAt'>) {
  const next: RecentVisit = { ...visit, visitedAt: Date.now() }
  const items = [
    next,
    ...readRecentVisits().filter((item) => item.to !== visit.to),
  ].slice(0, MAX_VISITS)
  try {
    window.localStorage.setItem(RECENT_VISITS_KEY, JSON.stringify(items))
  } catch {
    /* Recent visits are best-effort UI state. */
  }
  window.dispatchEvent(new Event(RECENT_VISITS_EVENT))
}

export function useRecentVisits(currentTo: string): RecentVisit[] {
  const [visits, setVisits] = useState<RecentVisit[]>(() =>
    readRecentVisits().filter((item) => item.to !== currentTo),
  )

  useEffect(() => {
    function update() {
      setVisits(readRecentVisits().filter((item) => item.to !== currentTo))
    }
    update()
    window.addEventListener(RECENT_VISITS_EVENT, update)
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener(RECENT_VISITS_EVENT, update)
      window.removeEventListener('storage', update)
    }
  }, [currentTo])

  return visits
}
