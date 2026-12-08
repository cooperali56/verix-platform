import { Copy, KeyRound, Shield, ShieldX, Trash2, Users, X } from 'lucide-react'
import { useRef, useState, useEffect } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'

import {
  Button,
  EmptyState,
  Skeleton,
  Surface,
  useToast,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import {
  PermissionDetailPanel,
  PermissionsPage,
} from '@/modules/permissions/permissions-page'
import type { PermissionDetails } from '@/modules/permissions/api'
import { listPermissions } from '@/modules/permissions/api'
import {
  RoleDetailPanel,
  RolesPage,
  type RolesHandle,
} from '@/modules/roles/roles-page'
import type { RoleDetails } from '@/modules/roles/api'
import { listRoles } from '@/modules/users/api'
import {
  UserDetailPanel,
  UserManagementPage,
  type UserManagementHandle,
} from '@/modules/users/user-management-page'
import { listUsers, type UserDetails } from '@/modules/users/api'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import {
  clearSessionState,
  readSessionState,
  writeSessionState,
} from '@/shared/lib/session-state'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import styles from './access-workspace.module.css'

export type AccessView = 'users' | 'roles' | 'permissions'

type Selection =
  | { type: 'users'; user: UserDetails }
  | { type: 'roles'; role: RoleDetails }
  | { type: 'permissions'; permission: PermissionDetails }
  | null

const SELECTION_KEY_PREFIX = 'verix-access-selection:'

function readSelection(key: string, view: AccessView): Selection {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { view?: string; data?: Selection }
    if (parsed.view !== view || !parsed.data || parsed.data.type !== view) {
      return null
    }
    return parsed.data
  } catch {
    return null
  }
}

const VIEWS: Array<{
  id: AccessView
  label: string
  to: string
  permission: string
  tone: 'information' | 'intelligence' | 'warning'
  unit: string
}> = [
  {
    id: 'users',
    label: '用户',
    to: '/app/settings/users',
    permission: 'user:read',
    tone: 'information',
    unit: '个',
  },
  {
    id: 'roles',
    label: '角色',
    to: '/app/settings/roles',
    permission: 'role:read',
    tone: 'intelligence',
    unit: '个',
  },
  {
    id: 'permissions',
    label: '权限',
    to: '/app/settings/permissions',
    permission: 'permission:read',
    tone: 'warning',
    unit: '项',
  },
]

export function AccessSettingsRedirect() {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const first = VIEWS.find((item) => hasPermission(user, item.permission))
  if (first) return <Navigate to={first.to} replace />
  return (
    <EmptyState
      icon={ShieldX}
      title="无权限访问用户与权限"
      description="当前账号缺少读取用户、角色或权限的权限。"
    />
  )
}

export function AccessWorkspacePage({ view }: { view: AccessView }) {
  useDocumentTitle('用户与权限 · VERIX')
  const navigate = useNavigate()
  const { state } = useAuth()
  const { toast } = useToast()
  const [searchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const focus = searchParams.get('focus') === '1'
  const user = state.status === 'authenticated' ? state.user : null
  const canReadUsers = hasPermission(user, 'user:read')
  const canReadRoles = hasPermission(user, 'role:read')
  const canReadPermissions = hasPermission(user, 'permission:read')
  const selectionKey = `${SELECTION_KEY_PREFIX}${user?.id ?? 'anonymous'}:${view}`
  const scrollKey = `verix-access-scroll:${user?.id ?? 'anonymous'}:${view}`
  const [selection, setSelection] = useState<Selection>(() =>
    readSelection(selectionKey, view),
  )
  const [inspectorVersion, setInspectorVersion] = useState(0)
  const usersRef = useRef<UserManagementHandle>(null)
  const rolesRef = useRef<RolesHandle>(null)

  const available = VIEWS.filter((item) => hasPermission(user, item.permission))
  const active = VIEWS.find((item) => item.id === view)

  const usersTotal = useApiResource(
    'access:users:total',
    (signal) => listUsers({ q: '', limit: 1, offset: 0 }, signal),
    canReadUsers,
  )
  const usersEnabled = useApiResource(
    'access:users:enabled',
    (signal) =>
      listUsers({ q: '', enabled: true, limit: 1, offset: 0 }, signal),
    canReadUsers,
  )
  const rolesCatalog = useApiResource(
    'access:roles:catalog',
    listRoles,
    canReadRoles,
  )
  const permissionCatalog = useApiResource(
    'access:permissions',
    listPermissions,
    canReadPermissions,
  )

  useEffect(() => {
    if (!selection) {
      clearSessionState(selectionKey)
      return
    }
    writeSessionState(selectionKey, { view, data: selection })
  }, [selection, selectionKey, view])

  useEffect(() => {
    const main = document.getElementById('main')
    if (!main) return
    const saved = readSessionState(scrollKey, { y: 0 })
    const restore = window.setTimeout(() => {
      main.scrollTop = Math.max(0, saved.y)
    }, 80)
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        writeSessionState(scrollKey, { y: main.scrollTop })
      })
    }
    main.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.clearTimeout(restore)
      if (frame) window.cancelAnimationFrame(frame)
      writeSessionState(scrollKey, { y: main.scrollTop })
      main.removeEventListener('scroll', onScroll)
    }
  }, [scrollKey])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.isComposing) return
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== 'k'
      ) {
        return
      }
      const input = document.querySelector<HTMLInputElement>(
        '#main [role="search"] input',
      )
      if (!input) return
      event.preventDefault()
      input.focus()
      input.select()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [view])

  if (!active || !hasPermission(user, active.permission)) {
    const fallback = available[0]
    if (fallback) {
      return (
        <EmptyState
          icon={ShieldX}
          title="无权限访问该视图"
          description="正在转到你有权访问的用户与权限视图。"
          action={
            <Button onClick={() => navigate(fallback.to, { replace: true })}>
              前往{fallback.label}
            </Button>
          }
        />
      )
    }
    return (
      <EmptyState
        icon={ShieldX}
        title="无权限访问用户与权限"
        description="当前账号缺少读取用户、角色或权限的权限。"
      />
    )
  }

  const roles = rolesCatalog.data
  const permissions = permissionCatalog.data ?? []

  const summary = [
    {
      ...VIEWS[0]!,
      total: usersTotal.data?.total,
      part: usersEnabled.data?.total,
      partLabel: '启用',
      loading:
        usersTotal.status === 'loading' || usersEnabled.status === 'loading',
      error: usersTotal.status === 'error' || usersEnabled.status === 'error',
    },
    {
      ...VIEWS[1]!,
      total: roles?.stats.total,
      part: roles?.stats.builtin,
      partLabel: '内置',
      loading: rolesCatalog.status === 'loading',
      error: rolesCatalog.status === 'error',
    },
    {
      ...VIEWS[2]!,
      total: permissions.length,
      part: permissions.filter((item) => item.protected).length,
      partLabel: '受保护',
      loading: permissionCatalog.status === 'loading',
      error: permissionCatalog.status === 'error',
    },
  ].filter((item) => hasPermission(user, item.permission))

  function selectUser(next: UserDetails) {
    setSelection({ type: 'users', user: next })
  }
  function selectRole(next: RoleDetails) {
    setSelection({ type: 'roles', role: next })
  }
  function selectPermission(next: PermissionDetails) {
    setSelection({ type: 'permissions', permission: next })
  }

  async function copyPermission() {
    if (selection?.type !== 'permissions') return
    try {
      await navigator.clipboard.writeText(selection.permission.code)
      toast({ tone: 'success', title: '已复制权限标识' })
    } catch {
      toast({
        tone: 'danger',
        title: '复制失败',
        description: '请手动选择文本复制。',
      })
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>用户与权限</h1>
      </header>

      <div className={styles.summary}>
        {summary.map((item) => {
          const ratio =
            item.total && item.part !== undefined
              ? Math.min(100, (item.part / item.total) * 100)
              : 0
          return (
            <button
              key={item.id}
              type="button"
              className={styles.summaryCard}
              data-tone={item.tone}
              data-view={item.id}
              data-active={item.id === view || undefined}
              aria-pressed={item.id === view}
              aria-label={`${item.label} ${item.total ?? '不可用'} ${item.unit}，${item.partLabel} ${item.part ?? '不可用'}`}
              onClick={() => navigate(item.to)}
            >
              <span className={styles.summaryCopy}>
                <span className={styles.summaryLabel}>{item.label}</span>
                <span className={styles.summaryValue}>
                  {item.error ? (
                    '—'
                  ) : item.loading && item.total === undefined ? (
                    <Skeleton width={54} height={34} />
                  ) : (
                    (item.total ?? '—')
                  )}
                  <small>{item.unit}</small>
                </span>
                <span className={styles.summaryLegend}>
                  {item.error
                    ? '数据暂不可用'
                    : `${item.partLabel} ${item.part ?? '—'}`}
                </span>
              </span>
              <span className={styles.summaryViz} aria-hidden="true">
                <span className={styles.summaryTrack}>
                  <span style={{ width: `${ratio}%` }} />
                </span>
                <span className={styles.summaryPercent}>
                  {item.total ? `${Math.round(ratio)}%` : '—'}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      <div className={styles.toolbar}>
        <nav
          className={styles.tabs}
          aria-label="用户与权限视图"
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            const tabs = Array.from(
              event.currentTarget.querySelectorAll<HTMLButtonElement>('button'),
            )
            const index = tabs.indexOf(
              document.activeElement as HTMLButtonElement,
            )
            if (index < 0) return
            event.preventDefault()
            const next = event.key === 'ArrowRight' ? index + 1 : index - 1
            tabs[(next + tabs.length) % tabs.length]?.focus()
          }}
        >
          {available.map((item) => (
            <button
              key={item.id}
              type="button"
              className={styles.tab}
              aria-pressed={item.id === view}
              onClick={() => navigate(item.to)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      <div className={styles.split}>
        <div className={styles.list}>
          {view === 'users' ? (
            <UserManagementPage
              ref={usersRef}
              key={`users:${query}`}
              initialSearch={query}
              autoSelect={focus}
              selectedUserId={
                selection?.type === 'users' ? selection.user.id : undefined
              }
              onSelectUser={selectUser}
              onDataChanged={() => setInspectorVersion((value) => value + 1)}
            />
          ) : view === 'roles' ? (
            <RolesPage
              ref={rolesRef}
              key={`roles:${query}`}
              initialSearch={query}
              autoSelect={focus}
              selectedRoleId={
                selection?.type === 'roles' ? selection.role.id : undefined
              }
              onSelectRole={selectRole}
              onDataChanged={() => setInspectorVersion((value) => value + 1)}
            />
          ) : (
            <PermissionsPage
              key={`permissions:${query}`}
              initialSearch={query}
              autoSelect={focus}
              selectedCode={
                selection?.type === 'permissions'
                  ? selection.permission.code
                  : undefined
              }
              onSelectPermission={selectPermission}
              onDataChanged={() => setInspectorVersion((value) => value + 1)}
            />
          )}
        </div>

        <Surface
          className={styles.inspector}
          role="complementary"
          aria-label="详情检查器"
        >
          <div className={styles.inspectorHead}>
            <h2>{active ? `${active.label}详情` : '详情'}</h2>
            {selection ? (
              <button
                type="button"
                className={styles.close}
                onClick={() => setSelection(null)}
                aria-label="关闭详情"
              >
                <X size={16} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className={styles.inspectorBody}>
            {!selection ? (
              <div className={styles.inspectorEmpty}>
                {view === 'users' ? (
                  <Users size={22} aria-hidden="true" />
                ) : view === 'roles' ? (
                  <Shield size={22} aria-hidden="true" />
                ) : (
                  <KeyRound size={22} aria-hidden="true" />
                )}
                <span>选择{active?.label}查看详情</span>
              </div>
            ) : selection.type === 'users' ? (
              <UserDetailPanel
                key={`users:${selection.user.id}:${inspectorVersion}`}
                userId={selection.user.id}
                roles={roles?.roles ?? []}
              />
            ) : selection.type === 'roles' ? (
              <RoleDetailPanel
                key={`roles:${selection.role.id}:${inspectorVersion}`}
                role={selection.role}
                canReadUsers={canReadUsers}
                permissions={permissions}
                onConfigure={
                  hasPermission(user, 'role:update') && !selection.role.builtin
                    ? () => rolesRef.current?.editRole(selection.role)
                    : undefined
                }
              />
            ) : (
              <PermissionDetailPanel
                key={`permissions:${selection.permission.code}:${inspectorVersion}`}
                permission={selection.permission}
              />
            )}
          </div>
          {selection?.type === 'users' &&
          (hasPermission(user, 'user:update') ||
            hasPermission(user, 'user:assign') ||
            hasPermission(user, 'user:status')) ? (
            <div className={styles.inspectorActions}>
              {hasPermission(user, 'user:update') ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => usersRef.current?.editUser(selection.user)}
                >
                  编辑
                </Button>
              ) : null}
              {hasPermission(user, 'user:assign') ? (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={selection.user.id === user?.id}
                  title={
                    selection.user.id === user?.id
                      ? '当前账号角色不可调整'
                      : undefined
                  }
                  onClick={() => usersRef.current?.assignRoles(selection.user)}
                >
                  分配角色
                </Button>
              ) : null}
              {hasPermission(user, 'user:status') ? (
                <Button
                  variant={selection.user.enabled ? 'danger' : 'secondary'}
                  size="sm"
                  disabled={selection.user.id === user?.id}
                  title={
                    selection.user.id === user?.id
                      ? '当前账号不可停用'
                      : undefined
                  }
                  onClick={() => usersRef.current?.toggleStatus(selection.user)}
                >
                  {selection.user.enabled ? '停用' : '启用'}
                </Button>
              ) : null}
            </div>
          ) : selection?.type === 'roles' &&
            (hasPermission(user, 'role:update') ||
              hasPermission(user, 'role:delete')) ? (
            <div className={styles.inspectorActions}>
              {hasPermission(user, 'role:update') ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={selection.role.builtin}
                  title={selection.role.builtin ? '内置角色受保护' : undefined}
                  onClick={() => rolesRef.current?.editRole(selection.role)}
                >
                  编辑
                </Button>
              ) : null}
              {hasPermission(user, 'role:update') ? (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={selection.role.builtin}
                  title={selection.role.builtin ? '内置角色受保护' : undefined}
                  onClick={() =>
                    rolesRef.current?.toggleRoleStatus(selection.role)
                  }
                >
                  {selection.role.enabled ? '停用' : '启用'}
                </Button>
              ) : null}
              {hasPermission(user, 'role:delete') ? (
                <Button
                  variant="danger"
                  size="sm"
                  leadingIcon={Trash2}
                  aria-label="删除角色"
                  disabled={
                    selection.role.builtin || selection.role.user_count > 0
                  }
                  title={
                    selection.role.builtin
                      ? '内置角色不可删除'
                      : selection.role.user_count > 0
                        ? '已绑定角色不可删除'
                        : undefined
                  }
                  onClick={() => rolesRef.current?.removeRole(selection.role)}
                />
              ) : null}
            </div>
          ) : selection?.type === 'permissions' ? (
            <div className={styles.inspectorActions}>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={Copy}
                onClick={() => void copyPermission()}
              >
                复制权限标识
              </Button>
            </div>
          ) : null}
        </Surface>
      </div>
    </div>
  )
}
