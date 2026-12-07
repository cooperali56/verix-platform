import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Check, LockKeyhole, Minus, Plus } from 'lucide-react'
import { Fragment, useRef, useState } from 'react'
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

function groupPermissions<T extends string>(permissions: readonly T[]) {
  const groups = new Map<string, T[]>()
  for (const permission of permissions) {
    const domain = permission.split(':')[0] ?? permission
    const group = groups.get(domain)
    if (group) group.push(permission)
    else groups.set(domain, [permission])
  }
  return groups
}

function PermissionMatrix({ data }: { data: RoleCatalog }) {
  const { t } = useTranslation('roles')
  const roleName = useRoleName()
  const [search, setSearch] = useState('')
  const [roleId, setRoleId] = useState('')
  const query = search.trim().toLowerCase()
  const roles = data.roles.filter((role) => !roleId || role.id === roleId)
  const groups = groupPermissions(
    data.permissions.filter((code) =>
      `${code} ${t(code, { nsSeparator: false, defaultValue: code })}`
        .toLowerCase()
        .includes(query),
    ),
  )
  return (
    <section
      className="min-w-0 overflow-hidden rounded-lg border bg-card"
      id="permission-matrix"
      aria-label={t('matrix')}
    >
      <div className="flex flex-wrap items-end gap-3 border-b p-4">
        <label className="grid min-w-0 flex-1 basis-52 gap-1.5 text-sm font-medium">
          {t('searchPermissions')}
          <input
            className="role-input"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          {t('roleFilter')}
          <select
            className="role-input"
            value={roleId}
            onChange={(event) => setRoleId(event.target.value)}
          >
            <option value="">{t('allMatrixRoles')}</option>
            {data.roles.map((role) => (
              <option key={role.id} value={role.id}>
                {roleName(role)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {groups.size === 0 && (
        <p role="status" className="p-4 text-sm text-muted-foreground">
          {t('noMatchingPermissions')}
        </p>
      )}
      <div
        className="max-h-[65dvh] min-w-0 overflow-auto"
        role="region"
        aria-label={t('matrix')}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The scroll region must support keyboard scrolling.
        tabIndex={0}
      >
        <table className="role-matrix w-full text-sm">
          <thead className="sticky top-0 z-20 bg-muted">
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-muted">
                {t('permission')}
              </th>
              {roles.map((role) => (
                <th scope="col" key={role.id}>
                  {roleName(role)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {Array.from(groups, ([domain, codes]) => (
              <Fragment key={domain}>
                <tr className="bg-muted">
                  <td colSpan={roles.length + 1}>
                    <code>{domain}</code>
                  </td>
                </tr>
                {codes.map((permission) => (
                  <tr key={permission}>
                    <th scope="row" className="sticky left-0 z-10 bg-card">
                      <span>
                        {t(permission, {
                          nsSeparator: false,
                          defaultValue: permission,
                        })}
                      </span>
                      <code className="block text-xs font-normal text-muted-foreground">
                        {permission}
                      </code>
                    </th>
                    {roles.map((role) => {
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
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Catalog({ data }: { data: RoleCatalog }) {
  const [search, setSearch] = useState('')
  const [selectedRole, setSelectedRole] = useState('')
  const { t } = useTranslation('roles')
  const permissions = usePermissions()
  const roleName = useRoleName()
  const [action, setAction] = useState<RoleAction>()
  const trigger = useRef<HTMLButtonElement>(null)
  const catalog = useRef<HTMLElement>(null)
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

  const role =
    matchingRoles.find((item) => item.id === selectedRole) ?? matchingRoles[0]
  const editable =
    role &&
    !role.builtin &&
    role.permissions.every((code) => allowed.includes(code))

  function open(next: RoleAction, button: HTMLButtonElement) {
    trigger.current = button
    setAction(next)
  }

  function close() {
    setAction(undefined)
    requestAnimationFrame(() => {
      if (trigger.current?.isConnected) trigger.current.focus()
      else catalog.current?.focus()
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
      {can(permissions, 'role:create') && (
        <div className="flex justify-end">
          <Button
            onClick={(event) => open({ type: 'create' }, event.currentTarget)}
          >
            <Plus data-icon="inline-start" aria-hidden="true" />
            {t('create')}
          </Button>
        </div>
      )}
      <div className="role-columns">
        <section
          className="min-w-0 self-start overflow-hidden rounded-lg border bg-card"
          aria-labelledby="role-catalog"
          ref={catalog}
          tabIndex={-1}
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
            {matchingRoles.map((item) => (
              <li key={item.id}>
                <Button
                  variant="ghost"
                  className="h-auto w-full justify-start rounded-none px-4 py-3 text-start whitespace-normal aria-pressed:bg-selected"
                  aria-pressed={item.id === role?.id}
                  onClick={() => setSelectedRole(item.id)}
                >
                  {item.builtin && <LockKeyhole aria-hidden="true" />}
                  <span className="min-w-0 wrap-anywhere">
                    {roleName(item)}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
        {role && (
          <section className="page-card min-w-0 self-start rounded-lg border bg-card">
            <header className="flex flex-wrap items-start justify-between gap-4">
              <div className="grid min-w-0 gap-2">
                <h2 className="section-title wrap-anywhere">
                  {roleName(role)}
                </h2>
                <span className="text-xs text-muted-foreground">
                  {t(role.builtin ? 'builtin' : 'custom')}
                </span>
                <div>
                  <BusinessNumber value={role.business_number} />
                  <TechnicalID value={role.id} />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {can(permissions, 'user:read') && (
                  <Button asChild variant="outline" size="sm">
                    <Link to="/identity/users" search={{ role: role.id }}>
                      {t('viewMembers')}
                    </Link>
                  </Button>
                )}
                {editable && can(permissions, 'role:update') && (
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
                {editable && can(permissions, 'role:delete') && (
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
            </header>
            {role.permissions.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {t('noMatchingPermissions')}
              </p>
            )}
            {Array.from(
              groupPermissions(role.permissions),
              ([domain, codes]) => (
                <div key={domain} className="grid gap-2 border-t pt-3">
                  <h3 className="text-sm font-semibold">
                    <code>{domain}</code>
                  </h3>
                  <ul className="flex flex-wrap gap-2">
                    {codes.map((code) => (
                      <li
                        key={code}
                        className="rounded-md border px-2 py-1 text-sm"
                      >
                        {t(code, { nsSeparator: false, defaultValue: code })}
                      </li>
                    ))}
                  </ul>
                </div>
              ),
            )}
          </section>
        )}
      </div>
      <div>
        <Button asChild variant="outline" size="sm">
          <Link to="/identity/permissions">{t('matrix')}</Link>
        </Button>
      </div>
      {can(permissions, 'user:assign') && !can(permissions, 'user:read') && (
        <MemberAssignment roles={data.roles} />
      )}
      {action && actionPermission && can(permissions, actionPermission) && (
        <RoleDialog action={action} allowed={allowed} close={close} />
      )}
    </div>
  )
}

export function RolesPage({ showMatrix = false }: { showMatrix?: boolean }) {
  const { t } = useTranslation('common')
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
      <PermissionMatrix data={query.data} />
    </div>
  ) : (
    <Catalog data={query.data} />
  )
}

export { MemberEditor } from './member-assignment'
export { rolesQuery } from './queries'
export { useRoleName } from './role-name'
