import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { isLocale, useLanguage } from '@/i18n'

export function LanguageMenu() {
  const { t } = useTranslation()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="toolbar-icon"
          aria-label={t('language')}
          title={t('language')}
        >
          <Languages aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label={t('language')}>
        <LanguageMenuOptions />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function LanguageMenuOptions() {
  const { t } = useTranslation()
  const { locale, setLocale } = useLanguage()
  return (
    <DropdownMenuRadioGroup
      value={locale}
      onValueChange={(value) => {
        if (isLocale(value)) void setLocale(value)
      }}
    >
      <DropdownMenuRadioItem value="zh-CN" lang="zh-CN">
        {t('localeZh')}
      </DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="en-US" lang="en-US">
        {t('localeEn')}
      </DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
  )
}
