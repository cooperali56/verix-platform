/**
 * Small tab-scoped persistence for workspace query/selection context.
 * Only non-secret UI state is stored; never tokens, passwords or credentials.
 */
export function readSessionState<T extends Record<string, unknown>>(
  key: string,
  fallback: T,
): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.sessionStorage.getItem(key)
    if (!raw) return fallback
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return fallback
    }
    return { ...fallback, ...(parsed as Partial<T>) }
  } catch {
    return fallback
  }
}

export function writeSessionState(key: string, value: unknown): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Session storage can be unavailable or full; UI state is non-critical.
  }
}

export function clearSessionState(key: string): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // Ignore unavailable storage.
  }
}
