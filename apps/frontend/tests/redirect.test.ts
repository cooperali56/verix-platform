import { describe, expect, it } from 'vitest'

import {
  DEFAULT_AUTH_REDIRECT,
  safeAuthRedirect,
} from '@/modules/auth/redirect'

describe('safeAuthRedirect', () => {
  it('keeps same-origin internal paths', () => {
    expect(safeAuthRedirect('/app')).toBe('/app')
    expect(safeAuthRedirect('/app?tab=quality#top')).toBe(
      '/app?tab=quality#top',
    )
    expect(safeAuthRedirect('/projects/abc')).toBe('/projects/abc')
  })

  it('falls back for missing, external and protocol-relative targets', () => {
    expect(safeAuthRedirect(undefined)).toBe(DEFAULT_AUTH_REDIRECT)
    expect(safeAuthRedirect(null)).toBe(DEFAULT_AUTH_REDIRECT)
    expect(safeAuthRedirect('https://evil.example/login')).toBe(
      DEFAULT_AUTH_REDIRECT,
    )
    expect(safeAuthRedirect('//evil.example/login')).toBe(DEFAULT_AUTH_REDIRECT)
    expect(safeAuthRedirect('/\\evil.example')).toBe(DEFAULT_AUTH_REDIRECT)
    expect(safeAuthRedirect('javascript:alert(1)')).toBe(DEFAULT_AUTH_REDIRECT)
    expect(safeAuthRedirect('%2F%2Fevil.example')).toBe(DEFAULT_AUTH_REDIRECT)
  })

  it('prevents redirect loops back to the login page', () => {
    expect(safeAuthRedirect('/login')).toBe(DEFAULT_AUTH_REDIRECT)
    expect(safeAuthRedirect('/login?next=/app')).toBe(DEFAULT_AUTH_REDIRECT)
  })
})
