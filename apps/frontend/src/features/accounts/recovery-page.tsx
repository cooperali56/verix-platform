import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { createApiClient } from '@/api/client'
import { Button } from '@/components/ui/button'
import { AuthPageLayout } from '@/features/auth'

import { AccountForm, Field } from './fields'
import { confirmPassword, PasswordFields } from './profile-page'

const recoveryApi = createApiClient()

export function RecoveryPage() {
  const { t } = useTranslation('accounts')
  const [done, setDone] = useState(false)
  return (
    <AuthPageLayout title={t('recover')} description={t('recoverIntro')}>
      <div className="mt-8 grid gap-5">
        {done ? (
          <p role="status" className="text-sm text-success">
            {t('redeemed')}
          </p>
        ) : (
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
        )}
        <div>
          <Button asChild variant="outline">
            <Link to="/login" search={{ next: undefined }}>
              {t('signIn')}
            </Link>
          </Button>
        </div>
      </div>
    </AuthPageLayout>
  )
}
