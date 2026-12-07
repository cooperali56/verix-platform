import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { LanguageMenu } from '@/components/ui/language-menu'
import { ThemeMenu } from '@/components/ui/theme-menu'
import { VerixMark } from '@/components/ui/verix-mark'

export function AuthPageLayout({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  const { t } = useTranslation(['auth', 'common'])
  return (
    <div className="login-layout">
      <header className="login-header">
        <span className="flex items-center gap-3 text-xl font-bold tracking-tight">
          <VerixMark className="size-6 fill-brand" />
          {t('common:brand')}
        </span>
        <div className="flex gap-2">
          <ThemeMenu />
          <LanguageMenu />
        </div>
      </header>
      <main className="login-main">
        <div className="login-art" aria-hidden="true">
          <div className="login-grid" />
          <VerixMark className="login-monogram" />
          <span className="login-workspace">{t('workspace')}</span>
        </div>
        <section className="login-panel" aria-labelledby="auth-heading">
          <div className="login-content">
            <h1 id="auth-heading">{title}</h1>
            <p className="mt-3 text-sm text-muted-foreground">{description}</p>
            {children}
          </div>
        </section>
      </main>
    </div>
  )
}
