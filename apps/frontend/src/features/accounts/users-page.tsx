import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CircleCheck,
  CircleMinus,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  UsersRound,
} from 'lucide-react'
import { type CSSProperties, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { apiClient } from '@/api/client'
import { Button } from '@/components/ui/button'
import { BusinessNumber, TechnicalID } from '@/components/ui/entity-id'
import { DataTable } from '@/components/ui/data-table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { LoadingState } from '@/components/ui/feedback'
import {
  ManagementCard,
  ManagementFilterBar,
  MetricCard,
  StatusLabel,
} from '@/components/ui/management-display'
import { can, usePermissions } from '@/features/auth'
import { MemberEditor, rolesQuery, useRoleName } from '@/features/roles'

import {
  accountQuery,
  newCode,
  userListKey,
  usersQuery,
  type Account,
} from './api'
import { AccountForm, Field, FormError } from './fields'
import { LoginHistory, useDate } from './profile-page'

function AccountInputs({ user }: { user?: Account }) {
  const { t } = useTranslation(['accounts', 'common'])
  return (
    <>
      <Field
        label={t('username')}
        name="username"
        required
        minLength={3}
        maxLength={64}
        pattern="[a-zA-Z0-9][a-zA-Z0-9._\\-]{2,63}"
        autoCapitalize="none"
        defaultValue={user?.username}
      />
      <Field
        label={t('name')}
        name="display_name"
        maxLength={100}
        defaultValue={user?.display_name ?? ''}
      />
    </>
  )
}

function Credential({ code }: { code: string }) {
  const { t } = useTranslation(['accounts', 'common'])
  return (
    <div className="grid gap-2 rounded-lg border bg-card p-3">
      <p className="text-sm text-muted-foreground">{t('credentialIntro')}</p>
      <Field label={t('credential')} value={code} readOnly autoComplete="off" />
      <div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void navigator.clipboard
              .writeText(code)
              .then(() => toast.success(t('copied')))
              .catch(() => toast.error(t('common:requestFailed')))
          }}
        >
          {t('copy')}
        </Button>
      </div>
    </div>
  )
}

function NewUser() {
  const { t } = useTranslation(['accounts', 'common'])
  const client = useQueryClient()
  const [code, setCode] = useState('')
  const [open, setOpen] = useState(false)
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        if (!value) setCode('')
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus data-icon="inline-start" aria-hidden="true" />
          {t('add')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto">
        <DialogTitle>{t('add')}</DialogTitle>
        <DialogDescription>{t('credentialIntro')}</DialogDescription>
        {code ? (
          <Credential code={code} />
        ) : (
          <AccountForm
            action={t('add')}
            submit={async (data) => {
              const generated = await newCode()
              await apiClient.post('/identity/users', {
                username: data.get('username'),
                display_name: data.get('display_name'),
                digest: generated.digest,
              })
              setCode(generated.code)
              await client.invalidateQueries({ queryKey: userListKey })
            }}
          >
            <AccountInputs />
          </AccountForm>
        )}
      </DialogContent>
    </Dialog>
  )
}

function UserDetail({ id }: { id: string }) {
  const { t } = useTranslation(['accounts', 'common'])
  const client = useQueryClient()
  const permissions = usePermissions()
  const query = useQuery(accountQuery(id))
  const roles = useQuery({
    ...rolesQuery,
    enabled: can(permissions, 'role:read'),
  })
  const [code, setCode] = useState('')
  if (query.isPending) return <LoadingState />
  if (query.isError) return <FormError error={query.error} />
  const user = query.data
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: userListKey }),
      client.invalidateQueries({ queryKey: ['identity', 'members'] }),
    ])
    toast.success(t('saved'))
  }
  return (
    <div className="grid min-w-0 gap-5">
      <div className="platform-user-detail-summary grid gap-2 rounded-lg p-4">
        <div className="flex flex-wrap items-center gap-3">
          <p className="section-title wrap-anywhere">{user.username}</p>
          <span
            className={
              user.enabled
                ? 'text-sm text-success'
                : 'text-sm text-muted-foreground'
            }
          >
            {t(user.enabled ? 'enabled' : 'disabled')}
          </span>
        </div>
        <BusinessNumber value={user.business_number} />
        <TechnicalID value={user.id} />
      </div>
      <section className="page-card rounded-lg border bg-card">
        <h3 className="section-title">{t('profileDetails')}</h3>
        {can(permissions, 'user:update') ? (
          <AccountForm
            action={t('save')}
            submit={async (data) => {
              await apiClient.put(`/identity/users/${id}`, {
                username: data.get('username'),
                display_name: data.get('display_name'),
              })
              await refresh()
            }}
          >
            <AccountInputs
              key={`${user.username}:${user.display_name}`}
              user={user}
            />
          </AccountForm>
        ) : (
          <p>{user.display_name || user.username}</p>
        )}
      </section>
      {can(permissions, 'user:assign') && roles.data && (
        <section className="page-card rounded-lg border bg-card">
          <h3 className="section-title">{t('roles')}</h3>
          <MemberEditor
            key={user.roles.join(',')}
            member={user}
            roles={roles.data.roles}
          />
        </section>
      )}
      <section className="page-card rounded-lg border bg-card">
        <h3 className="section-title">{t('security')}</h3>
        {can(permissions, 'user:status') && (
          <AccountForm
            action={t(user.enabled ? 'disable' : 'enable')}
            submit={async () => {
              await apiClient.put(`/identity/members/${id}/status`, {
                enabled: !user.enabled,
              })
              setCode('')
              await refresh()
            }}
          >
            <p className="text-sm text-muted-foreground">
              {t(user.enabled ? 'disableConfirm' : 'disabled')}
            </p>
          </AccountForm>
        )}
        {can(permissions, 'user:reset-password') &&
          user.enabled &&
          (code ? (
            <Credential code={code} />
          ) : (
            <AccountForm
              action={t('reset')}
              submit={async () => {
                const generated = await newCode()
                await apiClient.put(`/identity/users/${id}/password-reset`, {
                  digest: generated.digest,
                })
                setCode(generated.code)
              }}
            >
              <p className="text-sm text-muted-foreground">{t('resetIntro')}</p>
            </AccountForm>
          ))}
        <LoginHistory id={id} />
      </section>
    </div>
  )
}

const pageSize = 20

export function UsersPage({ initialRole = '' }: { initialRole?: string }) {
  const { t } = useTranslation(['accounts', 'common'])
  const permissions = usePermissions()
  const roleName = useRoleName()
  const date = useDate()
  const [filters, setFilters] = useState({
    text: '',
    status: '',
    role: initialRole,
  })
  const [offset, setOffset] = useState(0)
  const [view, setView] = useState<'table' | 'cards'>('table')
  const [selected, setSelected] = useState('')
  const detailTrigger = useRef<HTMLButtonElement>(null)
  const roles = useQuery({
    ...rolesQuery,
    enabled: can(permissions, 'role:read'),
  })
  const users = useQuery(
    usersQuery({
      q: filters.text,
      enabled: filters.status ? filters.status === 'enabled' : undefined,
      role_id: filters.role || undefined,
      offset,
      limit: pageSize,
    }),
  )
  const enabledUsers = useQuery(
    usersQuery({ enabled: true, limit: 1, offset: 0 }),
  )
  const disabledUsers = useQuery(
    usersQuery({ enabled: false, limit: 1, offset: 0 }),
  )
  const enabled = enabledUsers.data?.total
  const disabled = disabledUsers.data?.total
  const total =
    enabled !== undefined && disabled !== undefined
      ? enabled + disabled
      : undefined
  const activePercent =
    total && enabled !== undefined ? Math.round((enabled * 100) / total) : 0
  function openUser(id: string, trigger: HTMLButtonElement) {
    detailTrigger.current = trigger
    setSelected(id)
  }
  function filter(field: keyof typeof filters, value: string) {
    setFilters({ ...filters, [field]: value })
    setOffset(0)
  }
  return (
    <div className="page page-layout-fluid grid min-w-0 gap-5">
      <div className="platform-user-metrics">
        <MetricCard
          label={t('userTotal')}
          value={total ?? '—'}
          icon={UsersRound}
        />
        <MetricCard
          label={t('enabled')}
          value={enabled ?? '—'}
          icon={CircleCheck}
          tone="success"
        />
        <MetricCard
          label={t('disabled')}
          value={disabled ?? '—'}
          icon={CircleMinus}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="section-title">{t('userList')}</h2>
        {can(permissions, 'user:create') && <NewUser />}
      </div>
      <div className="platform-user-workspace">
        <div className="platform-user-results">
          <div
            className="platform-user-status-tabs"
            role="group"
            aria-label={t('status')}
          >
            {(['', 'enabled', 'disabled'] as const).map((status) => (
              <Button
                key={status}
                variant="ghost"
                size="sm"
                aria-pressed={filters.status === status}
                onClick={() => filter('status', status)}
              >
                {t(status || 'all')}
              </Button>
            ))}
          </div>
          <div className="px-4 py-3">
            <ManagementFilterBar
              label={t('search')}
              actions={
                <>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label={t('resetFilters')}
                    title={t('resetFilters')}
                    onClick={() => {
                      setFilters({ text: '', status: '', role: '' })
                      setOffset(0)
                    }}
                  >
                    <RotateCcw aria-hidden="true" />
                  </Button>
                  <Button
                    size="icon"
                    variant={view === 'table' ? 'secondary' : 'outline'}
                    aria-pressed={view === 'table'}
                    aria-label={t('tableView')}
                    title={t('tableView')}
                    onClick={() => setView('table')}
                  >
                    <List aria-hidden="true" />
                  </Button>
                  <Button
                    size="icon"
                    variant={view === 'cards' ? 'secondary' : 'outline'}
                    aria-pressed={view === 'cards'}
                    aria-label={t('cardView')}
                    title={t('cardView')}
                    onClick={() => setView('cards')}
                  >
                    <LayoutGrid aria-hidden="true" />
                  </Button>
                </>
              }
            >
              <label className="grid min-w-0 flex-1 basis-52 gap-1.5 text-sm font-medium">
                {t('search')}
                <input
                  className="role-input"
                  type="search"
                  placeholder={t('searchHint')}
                  maxLength={100}
                  value={filters.text}
                  onChange={(event) => filter('text', event.target.value)}
                />
              </label>
              {roles.data && (
                <label className="grid gap-1.5 text-sm font-medium">
                  {t('roles')}
                  <select
                    className="role-input"
                    value={filters.role}
                    onChange={(event) => filter('role', event.target.value)}
                  >
                    <option value="">{t('allRoles')}</option>
                    {roles.data.roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {roleName(role)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </ManagementFilterBar>
          </div>
          {users.isPending ? (
            <LoadingState />
          ) : users.isError ? (
            <FormError error={users.error} />
          ) : (
            <>
              {view === 'cards' && users.data.items.length > 0 ? (
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3 p-4">
                  {users.data.items.map((row) => (
                    <ManagementCard key={row.id}>
                      <Button
                        className="justify-start px-0"
                        variant="link"
                        onClick={(event) =>
                          openUser(row.id, event.currentTarget)
                        }
                      >
                        {row.display_name || row.username}
                      </Button>
                      <BusinessNumber value={row.business_number} />
                      <div>
                        <StatusLabel tone={row.enabled ? 'success' : 'neutral'}>
                          {t(row.enabled ? 'enabled' : 'disabled')}
                        </StatusLabel>
                      </div>
                    </ManagementCard>
                  ))}
                </div>
              ) : (
                <DataTable
                  label={t('title')}
                  rows={users.data.items}
                  rowKey={(row) => row.id}
                  empty={t('empty')}
                  columns={[
                    {
                      key: 'business_number',
                      label: t('businessNumber', { ns: 'common' }),
                      render: (row) => (
                        <BusinessNumber value={row.business_number} />
                      ),
                    },
                    {
                      key: 'username',
                      label: t('username'),
                      render: (row) => (
                        <div className="flex min-w-40 items-center gap-2.5">
                          <span
                            className="platform-user-avatar"
                            aria-hidden="true"
                          >
                            {Array.from(row.display_name || row.username)[0]}
                          </span>
                          <div className="grid min-w-0">
                            {row.display_name && (
                              <strong className="text-xs">
                                {row.display_name}
                              </strong>
                            )}
                            <Button
                              variant="link"
                              size="sm"
                              className="h-auto min-w-0 justify-start p-0 text-start font-mono text-xs whitespace-normal"
                              onClick={(event) =>
                                openUser(row.id, event.currentTarget)
                              }
                            >
                              {row.username}
                            </Button>
                          </div>
                        </div>
                      ),
                    },
                    {
                      key: 'status',
                      label: t('status'),
                      render: (row) => (
                        <StatusLabel tone={row.enabled ? 'success' : 'neutral'}>
                          {t(row.enabled ? 'enabled' : 'disabled')}
                        </StatusLabel>
                      ),
                    },
                    {
                      key: 'roles',
                      label: t('roles'),
                      render: (row) =>
                        roles.data?.roles
                          .filter((role) => row.roles.includes(role.id))
                          .map(roleName)
                          .join(' · ') || t('noRoles'),
                    },
                    {
                      key: 'created',
                      label: t('created'),
                      render: (row) => date(row.created_at),
                    },
                    {
                      key: 'details',
                      label: t('details'),
                      render: (row) => (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(event) =>
                            openUser(row.id, event.currentTarget)
                          }
                        >
                          {t('details')}
                        </Button>
                      ),
                    },
                  ]}
                />
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm">
                <p role="status" className="text-muted-foreground">
                  {t('count', {
                    from: users.data.items.length ? offset + 1 : 0,
                    to: offset + users.data.items.length,
                    total: users.data.total,
                  })}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!offset}
                    onClick={() => setOffset(offset - pageSize)}
                  >
                    {t('previous')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={offset + pageSize >= users.data.total}
                    onClick={() => setOffset(offset + pageSize)}
                  >
                    {t('next')}
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
        <aside aria-label={t('statusDistribution')}>
          <ManagementCard>
            <h2 className="text-sm font-semibold">{t('statusDistribution')}</h2>
            {total !== undefined ? (
              <>
                <div className="flex flex-wrap items-center gap-4">
                  <div
                    className="platform-status-chart"
                    style={
                      {
                        '--platform-status-angle': activePercent + '%',
                      } as CSSProperties
                    }
                    aria-hidden="true"
                  >
                    <span>{total}</span>
                  </div>
                  <dl className="grid flex-1 grid-cols-[1fr_auto] gap-x-3 gap-y-2 text-sm">
                    <dt className="text-success">{t('enabled')}</dt>
                    <dd>{enabled}</dd>
                    <dt className="text-muted-foreground">{t('disabled')}</dt>
                    <dd>{disabled}</dd>
                  </dl>
                </div>
              </>
            ) : enabledUsers.isError || disabledUsers.isError ? (
              <p className="text-sm text-muted-foreground">
                {t('statusUnavailable')}
              </p>
            ) : (
              <LoadingState />
            )}
          </ManagementCard>
        </aside>
      </div>
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected('')
        }}
      >
        <DialogContent
          onCloseAutoFocus={(event) => {
            if (!detailTrigger.current?.isConnected) return
            event.preventDefault()
            detailTrigger.current.focus()
          }}
          placement="inline-end"
        >
          <DialogTitle>{t('details')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
          {selected && <UserDetail id={selected} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
