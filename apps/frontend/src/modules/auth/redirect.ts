export const DEFAULT_AUTH_REDIRECT = '/app'

/**
 * Only same-origin internal paths are accepted. Protocol-relative URLs,
 * absolute URLs, login loops and backslash tricks fall back to the protected
 * application entry.
 */
export function safeAuthRedirect(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_AUTH_REDIRECT
  const candidate = value.trim()
  if (
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.startsWith('/\\')
  ) {
    return DEFAULT_AUTH_REDIRECT
  }
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(candidate)) return DEFAULT_AUTH_REDIRECT

  try {
    const origin =
      typeof window === 'undefined'
        ? 'http://localhost'
        : window.location.origin
    const url = new URL(candidate, origin)
    if (url.origin !== origin) return DEFAULT_AUTH_REDIRECT
    if (url.pathname.startsWith('//')) return DEFAULT_AUTH_REDIRECT
    if (url.pathname === '/login') return DEFAULT_AUTH_REDIRECT
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return DEFAULT_AUTH_REDIRECT
  }
}
