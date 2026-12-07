import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { densityOptions, useDensityStore } from '@/design-system/density'
import { themeOptions, useThemeStore } from '@/design-system/theme'
import { isLocale, useLanguage } from '@/i18n'

const themeIcons = { light: Sun, dark: Moon, system: Monitor }

function Preferences() {
  const { t } = useTranslation(['settings', 'common'])
  const preference = useThemeStore((state) => state.preference)
  const setPreference = useThemeStore((state) => state.setPreference)
  const density = useDensityStore((state) => state.density)
  const setDensity = useDensityStore((state) => state.setDensity)
  const { locale, setLocale } = useLanguage()

  return (
    <div className="settings-grid">
      <section
        className="page-card rounded-lg border bg-card"
        aria-labelledby="appearance"
      >
        <h2 id="appearance" className="section-title">
          {t('appearance')}
        </h2>
        <ToggleGroup
          type="single"
          value={preference}
          variant="outline"
          aria-labelledby="appearance"
          onValueChange={(value) => {
            const option = themeOptions.find((theme) => theme === value)
            if (option) setPreference(option)
          }}
        >
          {themeOptions.map((value) => {
            const Icon = themeIcons[value]
            return (
              <ToggleGroupItem key={value} value={value}>
                <Icon aria-hidden="true" />
                {t(value, { ns: 'common' })}
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>
      </section>
      <section
        className="page-card rounded-lg border bg-card"
        aria-labelledby="language"
      >
        <h2 id="language" className="section-title">
          {t('common:language')}
        </h2>
        <ToggleGroup
          type="single"
          value={locale}
          variant="outline"
          aria-labelledby="language"
          onValueChange={(value) => {
            if (isLocale(value)) void setLocale(value)
          }}
        >
          <ToggleGroupItem value="zh-CN" lang="zh-CN">
            {t('common:localeZh')}
          </ToggleGroupItem>
          <ToggleGroupItem value="en-US" lang="en-US">
            {t('common:localeEn')}
          </ToggleGroupItem>
        </ToggleGroup>
      </section>
      <section
        className="page-card settings-density rounded-lg border bg-card"
        aria-labelledby="density"
      >
        <div className="grid gap-1">
          <h2 id="density" className="section-title">
            {t('density')}
          </h2>
          <p className="text-sm text-muted-foreground" id="density-description">
            {t('densityDescription')}
          </p>
        </div>
        <ToggleGroup
          type="single"
          value={density}
          variant="outline"
          aria-labelledby="density"
          aria-describedby="density-description"
          onValueChange={(value) => {
            const option = densityOptions.find((mode) => mode === value)
            if (option) setDensity(option)
          }}
        >
          {densityOptions.map((value) => (
            <ToggleGroupItem key={value} value={value}>
              {t(value)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </section>
    </div>
  )
}

export function SettingsPage() {
  const { t } = useTranslation(['settings', 'workbench'])
  return (
    <div className="page page-layout-form grid min-w-0 gap-5">
      <header>
        <h1 className="page-title">{t('workbench:settings')}</h1>
        <p className="page-description">{t('description')}</p>
      </header>
      <Preferences />
    </div>
  )
}
