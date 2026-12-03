import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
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
      <div>
        <BusinessNumber value={user.business_number} />
        <TechnicalID value={user.id} />
      </div>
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
      {can(permissions, 'user:assign') && roles.data && (
        <section className="grid gap-2">
          <h3 className="font-semibold">{t('roles')}</h3>
          <MemberEditor
            key={user.roles.join(',')}
            member={user}
            roles={roles.data.roles}
          />
        </section>
      )}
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
    </div>
  )
}

const pageSize = 20

export function UsersPage() {
  const { t } = useTranslation(['accounts', 'common'])
  const permissions = usePermissions()
  const roleName = useRoleName()
  const date = useDate()
  const [filters, setFilters] = useState({ text: '', status: '', role: '' })
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState('')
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
  function filter(field: keyof typeof filters, value: string) {
    setFilters({ ...filters, [field]: value })
    setOffset(0)
  }
  return (
    <div className="page page-layout-fluid grid min-w-0 gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">{t('title')}</h1>
          <p className="page-description">{t('description')}</p>
        </div>
        {can(permissions, 'user:create') && <NewUser />}
      </header>
      <div className="flex flex-wrap items-end gap-3">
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
        <label className="grid gap-1.5 text-sm font-medium">
          {t('status')}
          <select
            className="role-input"
            value={filters.status}
            onChange={(event) => filter('status', event.target.value)}
          >
            <option value="">{t('all')}</option>
            <option value="enabled">{t('enabled')}</option>
            <option value="disabled">{t('disabled')}</option>
          </select>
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
      </div>
      {users.isPending ? (
        <LoadingState />
      ) : users.isError ? (
        <FormError error={users.error} />
      ) : (
        <>
          <DataTable
            label={t('title')}
            rows={users.data.items}
            rowKey={(row) => row.id}
            empty={t('empty')}
            columns={[
              {
                key: 'business_number',
                label: t('businessNumber', { ns: 'common' }),
                render: (row) => <BusinessNumber value={row.business_number} />,
              },
              {
                key: 'username',
                label: t('username'),
                render: (row) => (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-ml-2"
                    onClick={() => setSelected(row.id)}
                  >
                    {row.username}
                  </Button>
                ),
              },
              {
                key: 'name',
                label: t('name'),
                render: (row) => row.display_name || '—',
              },
              {
                key: 'status',
                label: t('status'),
                render: (row) => (
                  <span
                    className={
                      row.enabled
                        ? 'font-medium text-success'
                        : 'text-muted-foreground'
                    }
                  >
                    {t(row.enabled ? 'enabled' : 'disabled')}
                  </span>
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
            ]}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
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
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected('')
        }}
      >
        <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-2xl">
          <DialogTitle>{t('details')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
          {selected && <UserDetail id={selected} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
