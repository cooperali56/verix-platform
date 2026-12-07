import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { resolveTheme, useThemeStore } from '@/design-system/theme'
import { useWorkspaceStore } from '@/features/workbench/store'
import { i18n } from '@/i18n'
import { parseApiBaseUrl, parseApiProxyTarget } from '@/lib/env'

afterEach(cleanup)

describe('workspace preferences', () => {
  it('resolves all modes without replacing explicit preferences', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme('light', true)).toBe('light')
  })

  it('persists and restores theme preference', async () => {
    const { setPreference } = useThemeStore.getState()
    setPreference('dark')
    const persisted = localStorage.getItem('verix-theme')
    expect(persisted).toContain('dark')
    setPreference('light')
    localStorage.setItem('verix-theme', persisted ?? '')
    await useThemeStore.persist.rehydrate()
    expect(useThemeStore.getState().preference).toBe('dark')
    setPreference('system')
  })

  it('discards old global tabs while retaining workspace layout preferences', async () => {
    localStorage.setItem(
      'verix-workspace',
      JSON.stringify({
        version: 1,
        state: {
          tabs: ['/', '/settings'],
          railCollapsed: true,
          copilotOpen: false,
          layout: { workspace: 70, copilot: 30 },
        },
      }),
    )
    await useWorkspaceStore.persist.rehydrate()
    expect(JSON.parse(localStorage.getItem('verix-workspace') ?? '')).toEqual({
      version: 3,
      state: {
        railCollapsed: false,
        copilotOpen: false,
        layout: { workspace: 70, copilot: 30 },
      },
    })
  })
})

describe('configuration', () => {
  it('uses a same-origin versioned path and validates the server-only origin', () => {
    expect(parseApiBaseUrl(undefined)).toBe('/api/v1')
    expect(parseApiBaseUrl('/')).toBe('/api/v1')
    expect(parseApiBaseUrl('/verix/api/v1/')).toBe('/verix/api/v1')
    expect(parseApiProxyTarget('http://127.0.0.1:8000')).toBe(
      'http://127.0.0.1:8000',
    )
    expect(() => parseApiProxyTarget('https://example.test/path')).toThrow(
      'VERIX_API_PROXY_TARGET',
    )
  })

  it.each([
    '//elsewhere.test',
    '/api/v1?unexpected',
    '/x/../api/v1',
    'file:///tmp',
    '/\\server',
    'https://user:pass@example.test',
  ])('rejects unsafe or ambiguous base URL %s', (value) =>
    expect(() => parseApiBaseUrl(value)).toThrow('VITE_API_BASE_URL'),
  )
})

describe('feedback', () => {
  it('renders pending, empty and error content with suitable semantics', () => {
    const rendered = render(<LoadingState />)
    expect(screen.getByRole('status').textContent).toContain(i18n.t('loading'))
    rendered.rerender(<EmptyState />)
    expect(screen.getByText(i18n.t('emptyTitle'))).toBeTruthy()
    rendered.rerender(<ErrorState>Try again later.</ErrorState>)
    expect(screen.getByRole('alert').textContent).toContain('Try again later.')
  })
})
