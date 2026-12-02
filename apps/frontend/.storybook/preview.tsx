import type { Preview } from '@storybook/react-vite'
import { type ReactNode, useLayoutEffect, useMemo } from 'react'
import { I18nextProvider } from 'react-i18next'

import { densityOptions, type Density } from '@/design-system/density'
import '@/design-system/fonts'
import '@/design-system/styles.css'
import type { ColorTheme } from '@/design-system/theme'
import { createI18n, defaultLocale, isLocale, type Locale } from '@/i18n'

function WorkbenchPreview({
  theme,
  density,
  locale,
  children,
}: {
  theme: ColorTheme
  density: Density
  locale: Locale
  children: ReactNode
}) {
  const instance = useMemo(() => createI18n(locale), [locale])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.density = density
    document.documentElement.lang = locale
  }, [theme, density, locale])

  return (
    <I18nextProvider i18n={instance}>
      <div className="workspace-main min-h-36 bg-background text-foreground">
        <div className="page">{children}</div>
      </div>
    </I18nextProvider>
  )
}

const preview: Preview = {
  initialGlobals: { theme: 'light', locale: defaultLocale, density: 'auto' },
  globalTypes: {
    theme: {
      description: 'VERIX',
      toolbar: {
        icon: 'paintbrush',
        items: ['light', 'dark'],
        dynamicTitle: true,
      },
    },
    locale: {
      toolbar: {
        icon: 'globe',
        items: [
          { value: 'zh-CN', title: '简体中文' },
          { value: 'en-US', title: 'English' },
        ],
        dynamicTitle: true,
      },
    },
    density: {
      toolbar: {
        icon: 'expand',
        items: [...densityOptions],
        dynamicTitle: true,
      },
    },
  },
  decorators: [
    (Story, { globals }) => (
      <WorkbenchPreview
        theme={globals.theme === 'dark' ? 'dark' : 'light'}
        locale={isLocale(globals.locale) ? globals.locale : defaultLocale}
        density={
          densityOptions.find((mode) => mode === globals.density) ?? 'auto'
        }
      >
        <Story />
      </WorkbenchPreview>
    ),
  ],
  parameters: { a11y: { test: 'error' }, layout: 'fullscreen' },
}

export default preview
