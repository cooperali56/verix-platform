import { useTranslation } from 'react-i18next'
import { ChevronDown, Monitor, Moon, Sun } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  themeOptions,
  type ThemePreference,
  useThemeStore,
} from '@/design-system/theme'

const themeIcons = { light: Sun, dark: Moon, system: Monitor }

export function ThemeMenu() {
  const { t } = useTranslation()
  const preference = useThemeStore((state) => state.preference)
  const Icon = themeIcons[preference]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="toolbar-icon"
          aria-label={t('theme')}
          title={t('theme')}
        >
          <Icon aria-hidden="true" data-icon="inline-start" />
          <ChevronDown
            aria-hidden="true"
            data-icon="inline-end"
            className="toolbar-label"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label={t('theme')}>
        <ThemeMenuOptions />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ThemeMenuOptions() {
  const { t } = useTranslation()
  const preference = useThemeStore((state) => state.preference)
  const setPreference = useThemeStore((state) => state.setPreference)
  return (
    <DropdownMenuRadioGroup
      value={preference}
      onValueChange={(value) => setPreference(value as ThemePreference)}
    >
      {themeOptions.map((option) => {
        const OptionIcon = themeIcons[option]
        return (
          <DropdownMenuRadioItem value={option} key={option}>
            <OptionIcon aria-hidden="true" />
            {t(option)}
          </DropdownMenuRadioItem>
        )
      })}
    </DropdownMenuRadioGroup>
  )
}
