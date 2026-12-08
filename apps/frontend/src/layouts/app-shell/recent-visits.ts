import { useEffect, useMemo, useState } from 'react'

export type RecentVisit = {
  id: string
  label: string
  to: string
  visitedAt: number
}

export const RECENT_VISITS_PREFIX = 'verix-recent-visits:'
export const LEGACY_RECENT_VISITS_KEY = 'verix-recent-visits'
export const RECENT_VISITS_EVENT = 'verix:recent-visits'
const MAX_VISITS = 5

function storageKey(userId: string): string {
  return `${RECENT_VISITS_PREFIX}${userId}`
}

function isInternalPath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.startsWith('/\\')
  )
}

function isRecentVisit(value: unknown): value is RecentVisit {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<RecentVisit>
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.label === 'string' &&
    isInternalPath(candidate.to) &&
    typeof candidate.visitedAt === 'number'
  )
}

function readStored(userId: string): RecentVisit[] {
  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed.filter(isRecentVisit).slice(0, MAX_VISITS)
      : []
  } catch {
    return []
  }
}

function writeStored(userId: string, items: RecentVisit[]) {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(items))
  } catch {
    /* Recent visits are best-effort UI state. */
  }
}

export function readRecentVisits(
  userId: string | null | undefined,
): RecentVisit[] {
  if (!userId) return []
  return readStored(userId)
}

export function recordRecentVisit(
  userId: string | null | undefined,
  visit: Omit<RecentVisit, 'visitedAt'>,
) {
  if (!userId || !isInternalPath(visit.to)) return
  const next: RecentVisit = { ...visit, visitedAt: Date.now() }
  const items = [
    next,
    ...readStored(userId).filter((item) => item.to !== visit.to),
  ].slice(0, MAX_VISITS)
  writeStored(userId, items)
  window.dispatchEvent(new Event(RECENT_VISITS_EVENT))
}

/**
 * Drop entries that are no longer legal for this account (permission changes,
 * renamed routes, tampered storage). Returns the remaining visible entries.
 */
export function pruneRecentVisits(
  userId: string | null | undefined,
  allowedPaths: ReadonlySet<string>,
): RecentVisit[] {
  if (!userId) return []
  const stored = readStored(userId)
  const kept = stored.filter((item) => allowedPaths.has(item.to))
  if (kept.length !== stored.length) writeStored(userId, kept)
  return kept
}

export function useRecentVisits(
  currentTo: string,
  userId: string | null | undefined,
  allowedPaths: readonly string[],
): RecentVisit[] {
  const allowedKey = [...allowedPaths].sort().join('\n')
  const allowed = useMemo(() => new Set(allowedKey.split('\n')), [allowedKey])
  const [visits, setVisits] = useState<RecentVisit[]>(() =>
    pruneRecentVisits(userId, allowed).filter((item) => item.to !== currentTo),
  )

  useEffect(() => {
    function update() {
      setVisits(
        pruneRecentVisits(userId, allowed).filter(
          (item) => item.to !== currentTo,
        ),
      )
    }
    update()
    window.addEventListener(RECENT_VISITS_EVENT, update)
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener(RECENT_VISITS_EVENT, update)
      window.removeEventListener('storage', update)
    }
  }, [allowed, currentTo, userId])

  return visits
}
