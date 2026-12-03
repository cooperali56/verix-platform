import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useBlocker } from '@tanstack/react-router'
import {
  Activity,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { apiClient } from '@/api/client'
import { ApiError, apiErrorMessage } from '@/api/errors'
import type { components } from '@/api/generated/schema'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { ErrorState, LoadingState } from '@/components/ui/feedback'
import { AccessDenied, can, usePermissions } from '@/features/auth'
import { SystemHealth } from '@/features/system'

type Configuration = components['schemas']['Configuration']
type Definition = components['schemas']['Definition']
type Value = string | number
type Draft = Record<string, string | null>
const configurationKey = ['system', 'configuration'] as const
const categories = [
  { key: 'platform', icon: Settings2 },
  { key: 'security', icon: ShieldCheck },
  { key: 'defaults', icon: SlidersHorizontal },
  { key: 'status', icon: Activity },
] as const
type Category = (typeof categories)[number]['key']
const fieldKeys = [
  'platform_name',
  'login_attempts',
  'default_theme',
  'default_locale',
  'default_density',
] as const
type FieldKey = (typeof fieldKeys)[number]

function SettingField({
  field,
  definition,
  value,
  change,
}: {
  field: FieldKey
  definition: Definition
  value: string
  change: (value: string) => void
}) {
  const { t } = useTranslation(['configuration', 'common', 'settings'])
  function optionLabel(option: string) {
    if (option === 'zh-CN') return t('common:localeZh')
    if (option === 'en-US') return t('common:localeEn')
    if (option === 'system' || option === 'light' || option === 'dark')
      return t(option, { ns: 'common' })
    if (
      option === 'auto' ||
      option === 'compact' ||
      option === 'standard' ||
      option === 'comfortable'
    )
      return t(option, { ns: 'settings' })
    return option
  }
  return (
    <label className="grid max-w-xl gap-2 text-sm font-medium">
      {t(field)}
      {definition.kind === 'choice' ? (
        <select
          className="role-input"
          value={value}
          onChange={(event) => change(event.target.value)}
        >
          {definition.choices?.map((choice) => (
            <option key={choice} value={choice}>
              {optionLabel(choice)}
            </option>
          ))}
        </select>
      ) : (
        <input
          className="role-input"
          required
          value={value}
          type={definition.kind === 'integer' ? 'number' : 'text'}
          min={definition.min_value ?? undefined}
          max={definition.max_value ?? undefined}
          maxLength={definition.max_length ?? undefined}
          onChange={(event) => change(event.target.value)}
        />
      )}
      <span className="font-normal text-muted-foreground">
        {t('groupDefault', { value: optionLabel(String(definition.default)) })}
      </span>
    </label>
  )
}

function ConfigurationEditor({
  initial,
  canWrite,
  canReadStatus,
}: {
  initial: Configuration
  canWrite: boolean
  canReadStatus: boolean
}) {
  const { t } = useTranslation(['configuration', 'common'])
  const queryClient = useQueryClient()
  const [category, setCategory] = useState<Category>('platform')
  const [base, setBase] = useState(initial)
  const [draft, setDraft] = useState<Draft>({})
  const [confirming, setConfirming] = useState(false)
  const dirty = Object.keys(draft).length > 0
  const blocker = useBlocker({
    shouldBlockFn: ({ next }) =>
      dirty &&
      next.pathname !== '/login' &&
      next.pathname !== '/system-settings',
    enableBeforeUnload: dirty,
    withResolver: true,
  })
  const activeFields = fieldKeys.filter(
    (key) => base.definitions[key]?.group === category,
  )
  const mutation = useMutation({
    mutationFn: async (confirmSecurity: boolean) => {
      const changes: Record<string, Value | null> = {}
      for (const [key, value] of Object.entries(draft)) {
        changes[key] =
          value === null
            ? null
            : base.definitions[key]?.kind === 'integer'
              ? Number(value)
              : value
      }
      const result = await apiClient.put<Configuration>(
        '/system/configuration',
        {
          version: base.version,
          changes,
          confirm_security: confirmSecurity,
        },
      )
      return result.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(configurationKey, data)
      setBase(data)
      setDraft({})
      setConfirming(false)
      toast.success(t('saved'))
    },
  })
  const refresh = useMutation({
    mutationFn: async () =>
      (await apiClient.get<Configuration>('/system/configuration')).data,
    onSuccess: (data) => {
      queryClient.setQueryData(configurationKey, data)
      setBase(data)
      setDraft({})
      mutation.reset()
    },
  })
  const conflict =
    mutation.error instanceof ApiError && mutation.error.status === 409
  const hints = {
    platform: 'platformHint',
    security: 'securityHint',
    defaults: 'defaultsHint',
  } as const

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!dirty || !canWrite || mutation.isPending || conflict) return
    if (Object.hasOwn(draft, 'login_attempts')) setConfirming(true)
    else mutation.mutate(false)
  }

  return (
    <div className="configuration-layout">
      <nav
        aria-label={t('categories')}
        className="flex flex-wrap gap-2 self-start rounded-lg border bg-card p-2 sm:flex-col"
      >
        {categories
          .filter(({ key }) => key !== 'status' || canReadStatus)
          .map(({ key, icon: Icon }) => (
            <Button
              key={key}
              variant={category === key ? 'secondary' : 'ghost'}
              className="justify-start"
              aria-current={category === key ? 'true' : undefined}
              onClick={() => setCategory(key)}
            >
              <Icon data-icon="inline-start" aria-hidden="true" />
              {t(key)}
            </Button>
          ))}
      </nav>
      {category === 'status' ? (
        <StatusPanel />
      ) : (
        <form
          className="grid min-w-0 gap-5 rounded-lg border bg-card p-5"
          onSubmit={submit}
        >
          <header>
            <h2 className="section-title">{t(category)}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t(hints[category])}
            </p>
          </header>
          <fieldset
            className="grid gap-4"
            disabled={!canWrite || mutation.isPending || refresh.isPending}
          >
            {activeFields.map((field) => {
              const definition = base.definitions[field]
              if (!definition) return null
              const value = draft[field]
              return (
                <SettingField
                  key={field}
                  field={field}
                  definition={definition}
                  value={String(
                    value === null
                      ? definition.default
                      : (value ?? base.values[field]),
                  )}
                  change={(next) =>
                    setDraft((previous) => {
                      const updated = { ...previous }
                      if (String(base.values[field]) === next)
                        delete updated[field]
                      else updated[field] = next
                      return updated
                    })
                  }
                />
              )
            })}
          </fieldset>
          {mutation.error && (
            <ErrorState>
              {conflict
                ? t('conflict')
                : t(apiErrorMessage(mutation.error), { ns: 'common' })}
            </ErrorState>
          )}
          {refresh.error && (
            <ErrorState>
              {t(apiErrorMessage(refresh.error), { ns: 'common' })}
            </ErrorState>
          )}
          <footer className="grid gap-3 border-t pt-4">
            <div role="status" className="text-sm text-muted-foreground">
              {dirty ? t('dirty') : t('revision', { version: base.version })}
            </div>
            {canWrite ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  disabled={!dirty || mutation.isPending || conflict}
                >
                  {t('save')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={mutation.isPending || conflict}
                  onClick={() =>
                    setDraft((previous) => ({
                      ...previous,
                      ...Object.fromEntries(
                        activeFields.map((field) => [field, null]),
                      ),
                    }))
                  }
                >
                  {t('restore')}
                </Button>
                {conflict && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={refresh.isPending}
                    onClick={() => refresh.mutate()}
                  >
                    {t('loadLatest')}
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{t('readOnly')}</p>
            )}
          </footer>
        </form>
      )}
      <Dialog
        open={confirming}
        onOpenChange={(open) => {
          if (!mutation.isPending) setConfirming(open)
        }}
      >
        <DialogContent>
          <DialogTitle>{t('secureConfirm')}</DialogTitle>
          <DialogDescription>{t('secureImpact')}</DialogDescription>
          {mutation.error && (
            <ErrorState>
              {conflict
                ? t('conflict')
                : t(apiErrorMessage(mutation.error), { ns: 'common' })}
            </ErrorState>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => setConfirming(false)}
            >
              {t('common:cancel')}
            </Button>
            <Button
              disabled={mutation.isPending || conflict}
              onClick={() => mutation.mutate(true)}
            >
              {t('confirm')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={blocker.status === 'blocked'}
        onOpenChange={(open) => {
          if (!open) blocker.reset?.()
        }}
      >
        <DialogContent>
          <DialogTitle>{t('dirty')}</DialogTitle>
          <DialogDescription>{t('leave')}</DialogDescription>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => blocker.reset?.()}>
              {t('stay')}
            </Button>
            <Button variant="destructive" onClick={() => blocker.proceed?.()}>
              {t('discard')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function StatusPanel() {
  const { t } = useTranslation(['configuration', 'common'])
  const result = useQuery({
    queryKey: ['system', 'version'],
    queryFn: async ({ signal }) =>
      (
        await apiClient.get<components['schemas']['SystemVersion']>(
          '/system/version',
          { signal },
        )
      ).data,
  })
  return (
    <div className="grid min-w-0 gap-4">
      <SystemHealth />
      <section
        className="rounded-lg border bg-card p-5"
        aria-label={t('status')}
      >
        <h2 className="section-title">{t('status')}</h2>
        {result.isPending ? (
          <LoadingState />
        ) : result.isError ? (
          <ErrorState>
            {t(apiErrorMessage(result.error), { ns: 'common' })}
          </ErrorState>
        ) : (
          <dl className="mt-3 grid grid-cols-[1fr_auto] gap-3 text-sm">
            <dt>{t('platformVersion')}</dt>
            <dd className="font-mono">{result.data.platform_version}</dd>
            <dt>{t('apiVersion')}</dt>
            <dd className="font-mono">{result.data.api_version}</dd>
          </dl>
        )}
      </section>
    </div>
  )
}

function AuthorizedConfiguration() {
  const { t } = useTranslation(['configuration', 'common'])
  const permissions = usePermissions()
  const result = useQuery({
    queryKey: configurationKey,
    queryFn: async ({ signal }) =>
      (await apiClient.get<Configuration>('/system/configuration', { signal }))
        .data,
  })
  return (
    <div className="page page-layout-workspace grid min-w-0 gap-6">
      <header>
        <h1 className="page-title">{t('title')}</h1>
        <p className="page-description">{t('intro')}</p>
      </header>
      {result.isPending ? (
        <LoadingState />
      ) : result.isError ? (
        <ErrorState>
          {t(apiErrorMessage(result.error), { ns: 'common' })}
        </ErrorState>
      ) : (
        <ConfigurationEditor
          initial={result.data}
          canWrite={can(permissions, 'config:update')}
          canReadStatus={can(permissions, 'system:read')}
        />
      )}
    </div>
  )
}

export function ConfigurationPage() {
  const permissions = usePermissions()
  return can(permissions, 'config:read') ? (
    <AuthorizedConfiguration />
  ) : (
    <AccessDenied />
  )
}
