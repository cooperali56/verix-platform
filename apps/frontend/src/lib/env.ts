export const API_PREFIX = '/api/v1'

export function parseApiBaseUrl(value: unknown): string {
  if (value === undefined || value === '' || value === '/') return API_PREFIX
  if (
    typeof value !== 'string' ||
    !/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\/?$/.test(value) ||
    !value.replace(/\/$/, '').endsWith(API_PREFIX)
  ) {
    throw new Error(
      'VITE_API_BASE_URL must be a same-origin path ending in /api/v1.',
    )
  }
  return value.replace(/\/$/, '')
}

export function parseApiProxyTarget(value: string): string {
  const url = URL.canParse(value) ? new URL(value) : null
  if (
    !url ||
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('VERIX_API_PROXY_TARGET must be an HTTP(S) origin.')
  }
  return url.origin
}
