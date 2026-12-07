import { Link } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { apiClient } from '@/api/client'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { LoadingState } from '@/components/ui/feedback'

import { loginsQuery, profileQuery, sessionsQuery } from './api'
import { AccountForm, Field, FormError } from './fields'

export function useDate() {
  const { i18n } = useTranslation()
  const formatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  return (value: string) => formatter.format(new Date(value))
}

export function LoginHistory({ id }: { id?: string }) {
  const { t } = useTranslation('accounts')
  const date = useDate()
  const query = useQuery(loginsQuery(id))
  return (
    <section className="grid min-w-0 gap-3" aria-label={t('logins')}>
      <h2 className="section-title">{t('logins')}</h2>
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <FormError error={query.error} />
      ) : (
        <DataTable
          label={t('logins')}
          rows={query.data}
          rowKey={(row) => row.occurred_at}
          empty={t('empty')}
          columns={[
            {
              key: 'when',
              label: t('when'),
              render: (row) => date(row.occurred_at),
            },
            {
              key: 'result',
              label: t('result'),
              render: (row) => t(row.success ? 'success' : 'failure'),
            },
          ]}
        />
      )}
    </section>
  )
}

export function PasswordFields() {
  const { t } = useTranslation('accounts')
  return (
    <>
      <Field
        label={t('newPassword')}
        name="new_password"
        type="password"
        autoComplete="new-password"
        required
        minLength={15}
        maxLength={1024}
      />
      <Field
        label={t('confirmPassword')}
        name="confirmation"
        type="password"
        autoComplete="new-password"
        required
        minLength={15}
        maxLength={1024}
      />
      <p className="text-sm text-muted-foreground">{t('passwordHelp')}</p>
    </>
  )
}

export function confirmPassword(
  data: FormData,
  form: HTMLFormElement,
  message: string,
): string | undefined {
  const password = String(data.get('new_password'))
  const confirmation = form.elements.namedItem('confirmation')
  if (!(confirmation instanceof HTMLInputElement)) return
  if (password !== data.get('confirmation')) {
    confirmation.setCustomValidity(message)
    confirmation.reportValidity()
    confirmation.addEventListener(
      'input',
      () => confirmation.setCustomValidity(''),
      { once: true },
    )
    return
  }
  return password
}

function ActiveSessions() {
  const { t } = useTranslation('accounts')
  const client = useQueryClient()
  const date = useDate()
  const query = useQuery(sessionsQuery)
  const revoke = useMutation({
    mutationFn: async (id?: string) =>
      apiClient.delete(
        id ? `/identity/profile/sessions/${id}` : '/identity/profile/sessions',
      ),
    onSuccess: () => {
      toast.success(t('revoked'))
      return client.invalidateQueries({ queryKey: sessionsQuery.queryKey })
    },
  })
  return (
    <section className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title">{t('sessions')}</h2>
        <Button
          variant="outline"
          size="sm"
          disabled={
            !query.data?.some((row) => !row.current) || revoke.isPending
          }
          onClick={() => revoke.mutate(undefined)}
        >
          {t('revokeOthers')}
        </Button>
      </div>
      <FormError error={query.error || revoke.error} />
      {query.isPending ? (
        <LoadingState />
      ) : (
        query.data && (
          <DataTable
            label={t('sessions')}
            rows={query.data}
            rowKey={(row) => row.id}
            empty={t('empty')}
            columns={[
              {
                key: 'name',
                label: t('sessions'),
                render: (row) => t(row.current ? 'current' : 'otherSession'),
              },
              {
                key: 'start',
                label: t('when'),
                render: (row) => date(row.created_at),
              },
              {
                key: 'expiry',
                label: t('expiry'),
                render: (row) => date(row.expires_at),
              },
              {
                key: 'action',
                label: t('status'),
                render: (row) =>
                  !row.current && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={revoke.isPending}
                      onClick={() => revoke.mutate(row.id)}
                    >
                      {t('revoke')}
                    </Button>
                  ),
              },
            ]}
          />
        )
      )}
    </section>
  )
}

export function ProfilePage() {
  const { t } = useTranslation(['accounts', 'workbench'])
  const client = useQueryClient()
  const profile = useQuery(profileQuery)
  return (
    <div className="page page-layout-form grid min-w-0 gap-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="page-title">{t('profile')}</h1>
          <p className="page-description">{t('profileIntro')}</p>
        </div>
        <Button asChild variant="outline">
          <Link to="/account/preferences">{t('workbench:settings')}</Link>
        </Button>
      </header>
      <div className="account-grid">
        <section className="page-card content-start rounded-lg border bg-card">
          <h2 className="section-title">{t('profileDetails')}</h2>
          {profile.isPending ? (
            <LoadingState />
          ) : profile.isError ? (
            <FormError error={profile.error} />
          ) : (
            <AccountForm
              key={profile.data.username}
              action={t('save')}
              submit={async (data) => {
                await apiClient.put('/identity/profile', {
                  display_name: data.get('display_name'),
                })
                await client.invalidateQueries({
                  queryKey: profileQuery.queryKey,
                })
                toast.success(t('saved'))
              }}
            >
              <Field
                label={t('username')}
                value={profile.data.username}
                readOnly
              />
              <Field
                label={t('name')}
                name="display_name"
                defaultValue={profile.data.display_name ?? ''}
                maxLength={100}
                autoComplete="nickname"
              />
            </AccountForm>
          )}
        </section>
        <section className="page-card content-start rounded-lg border bg-card">
          <h2 className="section-title">{t('security')}</h2>
          <AccountForm
            action={t('changePassword')}
            error={t('badPassword')}
            submit={async (data, form) => {
              const password = confirmPassword(data, form, t('mismatch'))
              if (!password) return
              await apiClient.put('/identity/profile/password', {
                current_password: data.get('current_password'),
                new_password: password,
              })
              form.reset()
              await client.invalidateQueries({
                queryKey: sessionsQuery.queryKey,
              })
              toast.success(t('saved'))
            }}
          >
            <Field
              label={t('currentPassword')}
              name="current_password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={1024}
            />
            <PasswordFields />
          </AccountForm>
        </section>
      </div>
      <ActiveSessions />
      <LoginHistory />
    </div>
  )
}
