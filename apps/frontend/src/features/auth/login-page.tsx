import { Link } from '@tanstack/react-router'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { type FormEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ApiError, apiErrorMessage } from '@/api/errors'
import { Button } from '@/components/ui/button'
import { LanguageMenu } from '@/components/ui/language-menu'
import { ThemeMenu } from '@/components/ui/theme-menu'
import { VerixMark } from '@/components/ui/verix-mark'

import { signIn, useSession } from './session'

export function LoginPage({ onSignedIn }: { onSignedIn: () => void }) {
  const { t } = useTranslation(['auth', 'common', 'accounts'])
  const session = useSession((state) => state.session)
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<unknown>()
  const submitting = useRef(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    const data = new FormData(event.currentTarget)
    setPending(true)
    setSubmitted(true)
    setError(undefined)
    try {
      await signIn({
        username: String(data.get('username')),
        password: String(data.get('password')),
      })
      onSignedIn()
    } catch (failure) {
      setError(failure)
    } finally {
      submitting.current = false
      setPending(false)
    }
  }

  const visibleError =
    error instanceof ApiError && error.status === 401
      ? t('invalidCredentials')
      : error instanceof ApiError && error.status === 429
        ? t('rateLimited')
        : error
          ? t(apiErrorMessage(error), { ns: 'common' })
          : undefined
  const expired = !submitted && session.kind === 'anonymous' && session.expired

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
        <section className="login-panel" aria-labelledby="login-heading">
          <div className="login-content">
            <h1 id="login-heading">{t('title')}</h1>
            <p className="mt-3 text-sm text-muted-foreground">{t('intro')}</p>
            <form
              className="mt-8 grid gap-5"
              onSubmit={submit}
              aria-busy={pending}
            >
              <div className="grid gap-2">
                <label htmlFor="username">{t('username')}</label>
                <input
                  id="username"
                  className="login-input"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  maxLength={128}
                />
              </div>
              <div className="grid gap-2">
                <label htmlFor="password">{t('password')}</label>
                <div className="relative">
                  <input
                    id="password"
                    className="login-input w-full pr-12"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    maxLength={1024}
                  />
                  <Button
                    className="absolute top-1/2 right-1 -translate-y-1/2"
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={t(
                      showPassword ? 'hidePassword' : 'showPassword',
                    )}
                    onClick={() => setShowPassword((shown) => !shown)}
                  >
                    {showPassword ? (
                      <EyeOff aria-hidden="true" />
                    ) : (
                      <Eye aria-hidden="true" />
                    )}
                  </Button>
                </div>
              </div>
              {expired && (
                <p role="status" className="text-sm text-muted-foreground">
                  {t('expired')}
                </p>
              )}
              {visibleError && (
                <p role="alert" className="text-sm text-destructive">
                  {visibleError}
                </p>
              )}
              <Button
                className="mt-1 h-11 justify-between px-4"
                type="submit"
                disabled={pending}
              >
                {t(pending ? 'submitting' : 'submit')}
                <ArrowRight aria-hidden="true" data-icon="inline-end" />
              </Button>
            </form>
            <Link
              className="mt-5 inline-block text-sm font-medium text-primary"
              to="/recover"
            >
              {t('accounts:recover')}
            </Link>
          </div>
        </section>
      </main>
    </div>
  )
}
