import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ThemeProvider, useTheme } from '@/design-system'
import { useDocumentTitle } from '@/shared/lib/use-document-title'
import { apiClient } from '@/shared/api'
import {
  PlatformConfigProvider,
  usePlatformConfig,
} from '@/shared/config/platform-config'

function ConfigProbe() {
  const config = usePlatformConfig()
  return (
    <output
      aria-label="平台配置"
      data-name={config.platformName}
      data-theme={config.defaultTheme}
      data-locale={config.locale}
      data-requested-locale={config.requestedLocale}
      data-density={config.density}
      data-status={config.status}
      data-error={config.error ?? ''}
    />
  )
}

function ThemedProbe() {
  const { defaultTheme } = usePlatformConfig()
  return (
    <ThemeProvider platformTheme={defaultTheme}>
      <ConfigProbe />
      <ThemeState />
    </ThemeProvider>
  )
}

function TitleProbe() {
  useDocumentTitle('工作空间 · VERIX')
  return null
}

function ThemeState() {
  const { theme, setTheme } = useTheme()
  return (
    <div>
      <output aria-label="当前主题">{theme}</output>
      <button type="button" onClick={() => setTheme('platform')}>
        跟随平台
      </button>
      <button type="button" onClick={() => setTheme('dark')}>
        深色
      </button>
    </div>
  )
}

function stubDefaults(body: unknown) {
  vi.spyOn(apiClient, 'request').mockResolvedValue(body)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('platform configuration', () => {
  it('normalizes defaults and falls back for unsupported locale', async () => {
    stubDefaults({
      version: 4,
      platform_name: '  ACME  ',
      default_theme: 'light',
      default_locale: 'en-US',
      default_density: 'compact',
    })
    render(
      <PlatformConfigProvider>
        <ConfigProbe />
      </PlatformConfigProvider>,
    )
    await waitFor(() =>
      expect(screen.getByLabelText('平台配置').dataset.status).toBe('ready'),
    )
    const probe = screen.getByLabelText('平台配置')
    expect(probe.dataset.name).toBe('ACME')
    expect(probe.dataset.theme).toBe('light')
    expect(probe.dataset.locale).toBe('zh-CN')
    expect(probe.dataset.requestedLocale).toBe('en-US')
    expect(probe.dataset.density).toBe('compact')
    expect(document.documentElement.dataset.density).toBe('compact')
  })

  it('rejects invalid values and keeps safe fallbacks', async () => {
    stubDefaults({
      version: 'bad',
      platform_name: '',
      default_theme: 'neon',
      default_locale: 'fr-FR',
      default_density: 'tiny',
    })
    render(
      <PlatformConfigProvider>
        <ConfigProbe />
      </PlatformConfigProvider>,
    )
    await waitFor(() =>
      expect(screen.getByLabelText('平台配置').dataset.status).toBe('ready'),
    )
    const probe = screen.getByLabelText('平台配置')
    expect(probe.dataset.name).toBe('VERIX')
    expect(probe.dataset.theme).toBe('light')
    expect(probe.dataset.locale).toBe('zh-CN')
    expect(probe.dataset.density).toBe('standard')
  })

  it('uses platform theme when no explicit user theme exists and allows restoring inheritance', async () => {
    stubDefaults({
      version: 2,
      platform_name: 'VERIX',
      default_theme: 'light',
      default_locale: 'zh-CN',
      default_density: 'auto',
    })
    const user = userEvent.setup()
    render(
      <PlatformConfigProvider>
        <ThemedProbe />
      </PlatformConfigProvider>,
    )
    await waitFor(() =>
      expect(screen.getByLabelText('当前主题').textContent).toBe('light'),
    )
    await user.click(screen.getByRole('button', { name: '深色' }))
    expect(screen.getByLabelText('当前主题').textContent).toBe('dark')
    await user.click(screen.getByRole('button', { name: '跟随平台' }))
    expect(screen.getByLabelText('当前主题').textContent).toBe('light')
  })

  it('uses the configured platform name in document titles', async () => {
    stubDefaults({
      version: 3,
      platform_name: 'ACME',
      default_theme: 'dark',
      default_locale: 'zh-CN',
      default_density: 'auto',
    })
    render(
      <PlatformConfigProvider>
        <TitleProbe />
      </PlatformConfigProvider>,
    )
    await waitFor(() => expect(document.title).toBe('工作空间 · ACME'))
  })

  it('keeps safe fallback on fetch failure', async () => {
    vi.spyOn(apiClient, 'request').mockRejectedValue(new Error('offline'))
    render(
      <PlatformConfigProvider>
        <ConfigProbe />
      </PlatformConfigProvider>,
    )
    await waitFor(() =>
      expect(screen.getByLabelText('平台配置').dataset.status).toBe('error'),
    )
    const probe = screen.getByLabelText('平台配置')
    expect(probe.dataset.name).toBe('VERIX')
    expect(probe.dataset.theme).toBe('light')
    expect(probe.dataset.density).toBe('standard')
  })
})
