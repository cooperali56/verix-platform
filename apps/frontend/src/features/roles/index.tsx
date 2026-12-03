import { useQuery } from '@tanstack/react-query'
import { useRouterState } from '@tanstack/react-router'
import { Check, LockKeyhole, Minus, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ApiError, apiErrorMessage } from '@/api/errors'
import { BusinessNumber, TechnicalID } from '@/components/ui/entity-id'
import { Button } from '@/components/ui/button'
import { ErrorState, LoadingState } from '@/components/ui/feedback'
import { AccessDenied, can, usePermissions } from '@/features/auth'

import { MemberAssignment } from './member-assignment'
import { rolesQuery, type RoleCatalog } from './queries'
import { RoleDialog, type RoleAction } from './role-dialog'
import { useRoleName } from './role-name'

function PermissionMatrix({
  data,
  standalone = false,
}: {
  data: RoleCatalog
  standalone?: boolean
}) {
  const { t } = useTranslation('roles')
  const roleName = useRoleName()
  return (
    <section
      className="min-w-0 overflow-hidden rounded-lg border bg-card"
      aria-labelledby="permission-matrix"
    >
      {!standalone && (
        <div className="grid gap-1 border-b p-4">
          <h2 id="permission-matrix" className="section-title">
            {t('matrix')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t('matrixDescription')}
          </p>
        </div>
      )}
      <div
        className="min-w-0 overflow-x-auto"
        role="region"
        aria-labelledby="permission-matrix"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The scroll region must support keyboard scrolling.
        tabIndex={0}
      >
        <table className="role-matrix w-full text-sm">
          <thead className="bg-muted">
            <tr>
              <th scope="col">{t('permission')}</th>
              {data.roles.map((role) => (
                <th scope="col" key={role.id}>
                  {roleName(role)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.permissions.map((permission) => (
              <tr key={permission}>
                <th scope="row">
                  <span>{t(permission, { nsSeparator: false })}</span>
                  <code className="block text-xs font-normal text-muted-foreground">
                    {permission}
                  </code>
                </th>
                {data.roles.map((role) => {
                  const granted = role.permissions.includes(permission)
                  return (
                    <td key={role.id}>
                      {granted ? (
                        <Check
                          className="mx-auto size-4 text-success"
                          aria-hidden="true"
                        />
                      ) : (
                        <Minus
                          className="mx-auto size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                      <span className="sr-only">
                        {t(granted ? 'granted' : 'notGranted')}
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Catalog({ data }: { data: RoleCatalog }) {
  const [search, setSearch] = useState('')
  const { t } = useTranslation('roles')
  const permissions = usePermissions()
  const roleName = useRoleName()
  const [action, setAction] = useState<RoleAction>()
  const trigger = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const allowed = data.permissions.filter(
    (code) =>
      can(permissions, code) && !data.protected_permissions.includes(code),
  )

  const query = search.trim().toLowerCase()
  const matchingRoles = data.roles.filter(
    (role) =>
      roleName(role).toLowerCase().includes(query) ||
      role.business_number.toLowerCase().includes(query),
  )

  function open(next: RoleAction, button: HTMLButtonElement) {
    trigger.current = button
    setAction(next)
  }

  function close() {
    setAction(undefined)
    requestAnimationFrame(() => {
      if (trigger.current?.isConnected) trigger.current.focus()
      else heading.current?.focus()
    })
  }
  const actionPermission =
    action &&
    (action.type === 'create'
      ? 'role:create'
      : action.type === 'edit'
        ? 'role:update'
        : 'role:delete')

  return (
    <div className="page page-layout-fluid role-page">
      <div className="role-page-header flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="page-title" ref={heading} tabIndex={-1}>
            {t('title')}
          </h1>
          <p className="page-description">{t('description')}</p>
        </div>
        {can(permissions, 'role:create') && (
          <Button
            onClick={(event) => open({ type: 'create' }, event.currentTarget)}
          >
            <Plus data-icon="inline-start" aria-hidden="true" />
            {t('create')}
          </Button>
        )}
      </div>
      <div className="role-columns">
        <section
          className="min-w-0 self-start overflow-hidden rounded-lg border bg-card"
          aria-labelledby="role-catalog"
        >
          <h2 id="role-catalog" className="section-title border-b p-4">
            {t('catalog')}
          </h2>
          <label className="grid gap-1.5 border-b px-4 py-3 text-sm font-medium">
            {t('searchRoles')}
            <input
              className="role-input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          {matchingRoles.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">
              {t('noMatchingRoles')}
            </p>
          )}
          <ul className="divide-y">
            {matchingRoles.map((role) => {
              const editable =
                !role.builtin &&
                role.permissions.every((code) => allowed.includes(code))
              return (
                <li className="grid gap-2 px-4 py-3" key={role.id}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0 break-words text-sm font-semibold">
                      {roleName(role)}
                    </span>
                    {role.builtin && (
                      <LockKeyhole
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {t(role.builtin ? 'builtin' : 'custom')}
                  </span>
                  <div>
                    <BusinessNumber value={role.business_number} />
                    <TechnicalID value={role.id} />
                  </div>
                  {editable && (
                    <div className="flex flex-wrap gap-1">
                      {can(permissions, 'role:update') && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(event) =>
                            open({ type: 'edit', role }, event.currentTarget)
                          }
                        >
                          {t('edit')}
                        </Button>
                      )}
                      {can(permissions, 'role:delete') && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(event) =>
                            open({ type: 'delete', role }, event.currentTarget)
                          }
                        >
                          {t('delete')}
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
        <PermissionMatrix data={data} />
      </div>
      {can(permissions, 'user:assign') && (
        <MemberAssignment roles={data.roles} />
      )}
      {action && actionPermission && can(permissions, actionPermission) && (
        <RoleDialog action={action} allowed={allowed} close={close} />
      )}
    </div>
  )
}

export function RolesPage() {
  const showMatrix = useRouterState({
    select: ({ location }) => location.hash === 'permission-matrix',
  })
  const { t } = useTranslation(['common', 'roles'])
  const query = useQuery(rolesQuery)
  if (query.isPending)
    return (
      <div className="page page-layout-fluid">
        <LoadingState />
      </div>
    )
  if (query.isError) {
    if (query.error instanceof ApiError && query.error.status === 403)
      return <AccessDenied />
    return (
      <div className="page page-layout-fluid">
        <ErrorState>{t(apiErrorMessage(query.error))}</ErrorState>
      </div>
    )
  }
  return showMatrix ? (
    <div className="page page-layout-fluid grid gap-5">
      <header>
        <h1 id="permission-matrix" className="page-title">
          {t('roles:matrix')}
        </h1>
        <p className="page-description">{t('roles:matrixDescription')}</p>
      </header>
      <PermissionMatrix data={query.data} standalone />
    </div>
  ) : (
    <Catalog data={query.data} />
  )
}

export { MemberEditor } from './member-assignment'
export { rolesQuery } from './queries'
export { useRoleName } from './role-name'
