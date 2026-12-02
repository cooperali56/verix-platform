import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { createApiClient } from '@/api/client'
import { Button } from '@/components/ui/button'
import { LanguageMenu } from '@/components/ui/language-menu'
import { ThemeMenu } from '@/components/ui/theme-menu'

import { AccountForm, Field } from './fields'
import { confirmPassword, PasswordFields } from './profile-page'

const recoveryApi = createApiClient()

export function RecoveryPage() {
  const { t } = useTranslation('accounts')
  const [done, setDone] = useState(false)
  return (
    <main className="mx-auto grid max-w-lg gap-5 px-5 py-8">
      <div className="flex justify-end gap-2">
        <ThemeMenu />
        <LanguageMenu />
      </div>
      <header>
        <h1 className="page-title">{t('recover')}</h1>
        <p className="page-description">{t('recoverIntro')}</p>
      </header>
      {done ? (
        <p role="status">{t('redeemed')}</p>
      ) : (
        <div className="rounded-lg border bg-card p-5">
          <AccountForm
            action={t('save')}
            error={t('badCode')}
            submit={async (data, form) => {
              const password = confirmPassword(data, form, t('mismatch'))
              if (!password) return
              await recoveryApi.post(
                '/identity/recover',
                {
                  username: data.get('username'),
                  code: String(data.get('code')).trim(),
                  new_password: password,
                },
                { headers: { 'X-Verix-CSRF': '1' } },
              )
              form.reset()
              setDone(true)
            }}
          >
            <Field
              label={t('username')}
              name="username"
              autoComplete="username"
              required
              maxLength={128}
            />
            <Field
              label={t('credential')}
              name="code"
              type="password"
              autoComplete="one-time-code"
              required
              minLength={64}
              maxLength={64}
            />
            <PasswordFields />
          </AccountForm>
        </div>
      )}
      <div>
        <Button asChild variant="outline">
          <Link to="/login" search={{ next: undefined }}>
            {t('signIn')}
          </Link>
        </Button>
      </div>
    </main>
  )
}
