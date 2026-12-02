import { useTranslation } from 'react-i18next'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { type CSSProperties, useEffect, useLayoutEffect, useState } from 'react'
import { Toaster } from 'sonner'

import { createApiClient } from '@/api/client'
import type { components } from '@/api/generated/schema'
import { applyDefaultDensity, useDensityStore } from '@/design-system/density'
import { applyDefaultLocale, useLanguage } from '@/i18n'
import {
  applyDefaultTheme,
  mountTheme,
  useThemeStore,
} from '@/design-system/theme'

import { useSession } from '@/features/auth'

import { AppErrorBoundary } from './error-boundary'
import { queryClientFor } from './query-client'
import { router } from './router'

const publicApi = createApiClient()

const toastStyle = {
  '--normal-bg': 'var(--popover)',
  '--normal-text': 'var(--popover-foreground)',
  '--normal-border': 'var(--border)',
} as CSSProperties

export function App() {
  const scope = useSession((state) => state.scope)
  const queryClient = queryClientFor(scope)
  const { t } = useTranslation()
  const { locale } = useLanguage()
  const [platform, setPlatform] = useState('VERIX')
  useEffect(() => {
    const controller = new AbortController()
    void publicApi
      .get<components['schemas']['PublicDefaults']>('/system/defaults', {
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (controller.signal.aborted) return
        setPlatform(data.platform_name)
        applyDefaultTheme(data.default_theme)
        applyDefaultDensity(data.default_density)
        applyDefaultLocale(data.default_locale)
      })
      .catch(() => {
        /* Local defaults remain available during a service outage. */
      })
    return () => controller.abort()
  }, [])
  const density = useDensityStore((state) => state.density)
  useLayoutEffect(() => {
    document.documentElement.lang = locale
    document.title = t('documentTitle', { platform })
  }, [locale, t, platform])
  useLayoutEffect(() => {
    document.documentElement.dataset.density = density
  }, [density])

  const preference = useThemeStore((state) => state.preference)

  useLayoutEffect(
    () =>
      mountTheme(
        document.documentElement,
        window.matchMedia('(prefers-color-scheme: dark)'),
      ),
    [],
  )

  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <Toaster
          theme={preference}
          style={toastStyle}
          closeButton
          containerAriaLabel={t('notifications')}
          toastOptions={{ closeButtonAriaLabel: t('toastClose') }}
        />
      </QueryClientProvider>
    </AppErrorBoundary>
  )
}
