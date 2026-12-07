type Visit = {
  routeId: string
  projectId?: string
  schedules: boolean
  time: number
}

const maxVisits = 12

function storageKey(userId: string) {
  return 'verix-recent-visits:' + userId
}

function isVisit(value: unknown): value is Visit {
  if (typeof value !== 'object' || value === null) return false
  const visit = value as Partial<Visit>
  return (
    typeof visit.routeId === 'string' &&
    (visit.projectId === undefined || typeof visit.projectId === 'string') &&
    typeof visit.schedules === 'boolean' &&
    typeof visit.time === 'number' &&
    Number.isFinite(visit.time) &&
    visit.time > 0 &&
    visit.time <= Date.now()
  )
}

export function readVisits(userId: string): Visit[] {
  try {
    const raw = localStorage.getItem(storageKey(userId))
    const visits: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(visits)
      ? visits.filter(isVisit).slice(0, maxVisits)
      : []
  } catch {
    // Browsers can disable storage. The workspace still operates without history.
    return []
  }
}

export function recordVisit(
  userId: string,
  routeId: string,
  projectId: string | undefined,
  schedules: boolean,
) {
  const remaining = readVisits(userId).filter(
    (visit) =>
      visit.routeId !== routeId ||
      visit.projectId !== projectId ||
      visit.schedules !== schedules,
  )
  try {
    localStorage.setItem(
      storageKey(userId),
      JSON.stringify(
        [
          { routeId, projectId, schedules, time: Date.now() },
          ...remaining,
        ].slice(0, maxVisits),
      ),
    )
  } catch (error) {
    if (!(error instanceof DOMException)) throw error
  }
}
