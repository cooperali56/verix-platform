import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react'
import {
  Check,
  Copy,
  KeyRound,
  Pencil,
  Plus,
  Search,
  UserPlus,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import {
  Button,
  Dialog,
  Drawer,
  EmptyState,
  ErrorState,
  Icon,
  Input,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  useToast,
} from '@/design-system'
import {
  formatShortDate,
  toneForKey,
  type MineralTone,
} from '@/modules/access/access-tones'
import { AccessWorkspace } from '@/modules/access/access-workspace'
import styles from '@/modules/access/access-workspace.module.css'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError, userMessage } from '@/shared/api/errors'
import { formatShortTimestamp } from '@/shared/lib/date-time'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  createOneTimeCredential,
  createUser,
  getUser,
  getUserLogins,
  listRoles,
  listUsers,
  resetUserPassword,
  roleLabel,
  setUserRoles,
  setUserStatus,
  updateUser,
  type LoginDetails,
  type RoleDetails,
  type UserDetails,
} from './api'

type StatusFilter = 'all' | 'enabled' | 'disabled'

const PAGE_LIMIT = 20

const TONE_CLASS: Record<MineralTone, string> = {
  vermilion: styles.toneVermilion ?? '',
  cobalt: styles.toneCobalt ?? '',
  viridian: styles.toneViridian ?? '',
  marigold: styles.toneMarigold ?? '',
  berry: styles.toneBerry ?? '',
}

const DOT_CLASS: Record<MineralTone, string> = {
  vermilion: styles.dotVermilion ?? '',
  cobalt: styles.dotCobalt ?? '',
  viridian: styles.dotViridian ?? '',
  marigold: styles.dotMarigold ?? '',
  berry: styles.dotBerry ?? '',
}

const STATUS_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'enabled', label: '已启用' },
  { value: 'disabled', label: '已停用' },
] as const

type IssuedCredential = {
  userId: string
  username: string
  code: string
}

function CreateUserForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void
  onCreated: (user: UserDetails, code: string) => void
}) {
  const { toast } = useToast()
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanUsername = username.trim()
    if (!cleanUsername) {
      setError('请输入用户名。')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const credential = await createOneTimeCredential()
      const created = await createUser({
        username: cleanUsername,
        display_name: displayName.trim() || null,
        digest: credential.digest,
      })
      onCreated(created, credential.code)
    } catch (caught) {
      const msg = userMessage(caught, '创建用户失败。')
      setError(msg)
      toast(msg, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className={styles.formStack} onSubmit={handleSubmit} noValidate>
      <Input
        label="用户名"
        value={username}
        onChange={(event) => setUsername(event.target.value)}
        placeholder="例如 chen.yu"
        autoFocus
        maxLength={128}
        disabled={submitting}
        error={error ?? undefined}
      />
      <Input
        label="显示名"
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        placeholder="例如 陈宇"
        maxLength={128}
        disabled={submitting}
      />
      <div className={styles.pagerBtns} style={{ justifyContent: 'flex-end' }}>
        <Button variant="secondary" onClick={onCancel} disabled={submitting}>
          取消
        </Button>
        <Button
          type="submit"
          variant="vermilion"
          leadingIcon={UserPlus}
          loading={submitting}
        >
          创建并签发恢复码
        </Button>
      </div>
    </form>
  )
}

function EditUserForm({
  user,
  onCancel,
  onSaved,
}: {
  user: UserDetails
  onCancel: () => void
  onSaved: (updated: UserDetails) => void
}) {
  const { toast } = useToast()
  const [username, setUsername] = useState(user.username)
  const [displayName, setDisplayName] = useState(user.display_name ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanUsername = username.trim()
    if (!cleanUsername) {
      setError('用户名不能为空。')
      return
    }
    setError(null)
    setSaving(true)
    try {
      const updated = await updateUser(user.id, {
        username: cleanUsername,
        display_name: displayName.trim() || null,
      })
      onSaved(updated)
    } catch (caught) {
      const msg = userMessage(caught, '更新用户失败。')
      setError(msg)
      toast(msg, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className={styles.formStack} onSubmit={handleSubmit} noValidate>
      <Input
        label="用户名"
        value={username}
        onChange={(event) => setUsername(event.target.value)}
        maxLength={128}
        disabled={saving}
        error={error ?? undefined}
      />
      <Input
        label="显示名"
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        maxLength={128}
        disabled={saving}
      />
      <div className={styles.pagerBtns} style={{ justifyContent: 'flex-end' }}>
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          取消
        </Button>
        <Button type="submit" variant="vermilion" loading={saving}>
          保存修改
        </Button>
      </div>
    </form>
  )
}

export function UserManagementPage() {
  useDocumentTitle('用户管理 · VERIX')
  const { state } = useAuth()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const authUser = state.status === 'authenticated' ? state.user : null
  const canCreate = hasPermission(authUser, 'user:create')
  const canUpdate = hasPermission(authUser, 'user:update')
  const canAssign = hasPermission(authUser, 'user:assign')
  const canStatus = hasPermission(authUser, 'user:status')
  const canReset = hasPermission(authUser, 'user:reset-password')
  const canReadRoles = hasPermission(authUser, 'role:read')

  const [queryText, setQueryText] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [roleFilter, setRoleFilter] = useState('')
  const [offset, setOffset] = useState(0)
  const [reloadTick, setReloadTick] = useState(0)

  const [users, setUsers] = useState<UserDetails[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<{
    message: string
    requestId?: string
  } | null>(null)

  const [roles, setRoles] = useState<RoleDetails[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    searchParams.get('user'),
  )
  const [selectedDetail, setSelectedDetail] = useState<UserDetails | null>(null)
  const [logins, setLogins] = useState<LoginDetails[]>([])
  const [loginsLoading, setLoginsLoading] = useState(false)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [editUser, setEditUser] = useState<UserDetails | null>(null)
  const [credential, setCredential] = useState<IssuedCredential | null>(null)

  const refresh = useCallback(() => {
    setReloadTick((tick) => tick + 1)
  }, [])

  // Fetch roles catalog for filter and role chips
  useEffect(() => {
    if (!canReadRoles) return
    const controller = new AbortController()
    listRoles(controller.signal)
      .then((catalog) => setRoles(catalog.roles))
      .catch(() => {
        // Non-fatal: role names fall back to short ids if catalog unavailable.
      })
    return () => controller.abort()
  }, [canReadRoles, reloadTick])

  // Fetch user page
  useEffect(() => {
    const controller = new AbortController()
    const enabled =
      statusFilter === 'all' ? undefined : statusFilter === 'enabled'

    listUsers(
      {
        q: queryText.trim(),
        enabled,
        roleId: roleFilter || undefined,
        limit: PAGE_LIMIT,
        offset,
      },
      controller.signal,
    )
      .then((page) => {
        setUsers(page.items)
        setTotal(page.total)
        setLoadError(null)
        setLoading(false)
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return
        setLoadError({
          message: userMessage(caught, '无法加载用户列表。'),
          requestId: isApiError(caught) ? caught.requestId : undefined,
        })
        setLoading(false)
      })

    return () => controller.abort()
  }, [offset, queryText, reloadTick, roleFilter, statusFilter])

  // Fetch selected user detail & login history
  useEffect(() => {
    if (!selectedId) return
    const controller = new AbortController()
    Promise.all([
      getUser(selectedId, controller.signal),
      getUserLogins(selectedId, controller.signal).catch(() => []),
    ])
      .then(([detail, history]) => {
        setSelectedDetail(detail)
        setLogins(history)
        setLoginsLoading(false)
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setLoginsLoading(false)
      })
    return () => controller.abort()
  }, [reloadTick, selectedId])

  const activeUser = useMemo(() => {
    if (!selectedId) return null
    return (
      users.find((item) => item.id === selectedId) ??
      (selectedDetail?.id === selectedId ? selectedDetail : null)
    )
  }, [selectedDetail, selectedId, users])

  const roleMap = useMemo(
    () => new Map(roles.map((role) => [role.id, role])),
    [roles],
  )

  const metrics = useMemo(() => {
    const enabledInPage = users.filter((item) => item.enabled).length
    const disabledInPage = users.length - enabledInPage
    const assignedInPage = users.filter((item) => item.roles.length > 0).length
    const multiRoleInPage = users.filter((item) => item.roles.length > 1).length
    const enabledRatio =
      users.length > 0 ? Math.round((enabledInPage / users.length) * 100) : 0
    return {
      enabledInPage,
      disabledInPage,
      assignedInPage,
      multiRoleInPage,
      enabledRatio,
    }
  }, [users])

  function openInspector(userId: string) {
    setSelectedId(userId)
    setLoginsLoading(true)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('user', userId)
      return next
    })
  }

  function closeInspector() {
    setSelectedId(null)
    setSelectedDetail(null)
    setLogins([])
    setCredential(null)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('user')
      return next
    })
  }

  async function handleToggleStatus(target: UserDetails) {
    if (authUser?.id === target.id && target.enabled) {
      toast('不能停用当前正在使用的账号。', 'error')
      return
    }
    setBusyAction(`status:${target.id}`)
    try {
      await setUserStatus(target.id, !target.enabled)
      toast(
        `${target.display_name || target.username} 已${target.enabled ? '停用' : '启用'}`,
        'success',
      )
      refresh()
    } catch (caught) {
      toast(userMessage(caught, '更新账号状态失败。'), 'error')
    } finally {
      setBusyAction(null)
    }
  }

  async function handleToggleRole(target: UserDetails, roleId: string) {
    const nextRoles = target.roles.includes(roleId)
      ? target.roles.filter((id) => id !== roleId)
      : [...target.roles, roleId]
    setBusyAction(`role:${roleId}`)
    try {
      await setUserRoles(target.id, nextRoles)
      toast('角色授权已更新', 'success')
      refresh()
    } catch (caught) {
      toast(userMessage(caught, '更新角色授权失败。'), 'error')
    } finally {
      setBusyAction(null)
    }
  }

  async function handleResetPassword(target: UserDetails) {
    setBusyAction(`reset:${target.id}`)
    try {
      const nextCred = await createOneTimeCredential()
      await resetUserPassword(target.id, nextCred.digest)
      setCredential({
        userId: target.id,
        username: target.username,
        code: nextCred.code,
      })
      toast('已签发一次性恢复码', 'success')
    } catch (caught) {
      toast(userMessage(caught, '重置密码失败。'), 'error')
    } finally {
      setBusyAction(null)
    }
  }

  async function copyToClipboard(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast(`已复制${label}`, 'success')
    } catch {
      toast('复制失败，请手动选中复制。', 'error')
    }
  }

  const recoverUrl = credential
    ? `${window.location.origin}/recover?username=${encodeURIComponent(credential.username)}`
    : ''

  return (
    <AccessWorkspace
      activeTab="users"
      actions={
        canCreate ? (
          <Button
            variant="vermilion"
            leadingIcon={Plus}
            onClick={() => setCreateOpen(true)}
          >
            新建用户
          </Button>
        ) : null
      }
    >
      <section className={styles.metricStrip} aria-label="用户概览">
        <div className={`${styles.metricCard} ${styles.metricCardInk}`}>
          <div className={styles.metricTop}>
            <span className={styles.metricLabel}>
              <span className={`${styles.swatchDot} ${styles.dotInkSuccess}`} />
              匹配账号
            </span>
            <span className={`${styles.metricPill} ${styles.pillInk}`}>
              启用率 {metrics.enabledRatio}%
            </span>
          </div>
          <div className={styles.metricValueRow}>
            <span className={styles.metricValue}>
              {total}
              <span className={styles.metricDenom}>
                {' '}
                · 本页启用 {metrics.enabledInPage}
              </span>
            </span>
          </div>
          <div className={styles.metricTrack}>
            <div
              className={`${styles.metricFill} ${styles.dotInkSuccess}`}
              style={{ width: `${metrics.enabledRatio}%` }}
            />
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricTop}>
            <span className={styles.metricLabel}>
              <span className={`${styles.swatchDot} ${styles.dotCobalt}`} />
              已分配角色
            </span>
          </div>
          <div className={styles.metricValueRow}>
            <span className={styles.metricValue}>{metrics.assignedInPage}</span>
            <span className={`${styles.metricPill} ${styles.toneCobalt}`}>
              多角色 {metrics.multiRoleInPage}
            </span>
          </div>
          <div className={styles.metricTrack}>
            <div
              className={`${styles.metricFill} ${styles.dotCobalt}`}
              style={{
                width: `${users.length ? Math.round((metrics.assignedInPage / users.length) * 100) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricTop}>
            <span className={styles.metricLabel}>
              <span className={`${styles.swatchDot} ${styles.dotMarigold}`} />
              已停用账号
            </span>
          </div>
          <div className={styles.metricValueRow}>
            <span className={styles.metricValue}>{metrics.disabledInPage}</span>
            <span className={`${styles.metricPill} ${styles.toneMarigold}`}>
              冻结中
            </span>
          </div>
          <div className={styles.metricTrack}>
            <div
              className={`${styles.metricFill} ${styles.dotMarigold}`}
              style={{
                width: `${users.length ? Math.round((metrics.disabledInPage / users.length) * 100) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricTop}>
            <span className={styles.metricLabel}>
              <span className={`${styles.swatchDot} ${styles.dotBerry}`} />
              可用角色数
            </span>
          </div>
          <div className={styles.metricValueRow}>
            <span className={styles.metricValue}>{roles.length}</span>
            <span className={`${styles.metricPill} ${styles.toneBerry}`}>
              RBAC
            </span>
          </div>
          <div className={styles.metricTrack}>
            <div
              className={`${styles.metricFill} ${styles.dotBerry}`}
              style={{ width: roles.length > 0 ? '100%' : '0%' }}
            />
          </div>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            <div className={styles.searchWrap}>
              <span className={styles.searchIcon} aria-hidden="true">
                <Icon icon={Search} size="xs" />
              </span>
              <input
                type="search"
                className={styles.searchInput}
                placeholder="搜索用户名、姓名或编号"
                aria-label="搜索用户"
                value={queryText}
                onChange={(event) => {
                  setQueryText(event.target.value)
                  setOffset(0)
                }}
              />
            </div>

            <SegmentedControl
              size="sm"
              ariaLabel="按账号状态筛选"
              options={STATUS_OPTIONS}
              value={statusFilter}
              onChange={(next) => {
                setStatusFilter(next)
                setOffset(0)
              }}
            />

            {roles.length > 0 ? (
              <select
                className={styles.selectPill}
                aria-label="按角色筛选"
                value={roleFilter}
                onChange={(event) => {
                  setRoleFilter(event.target.value)
                  setOffset(0)
                }}
              >
                <option value="">全部角色</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {roleLabel(role)}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          <div className={styles.toolbarRight}>
            {users.length} / {total}
          </div>
        </div>

        {loadError ? (
          <div className={styles.loadingPad}>
            <ErrorState
              title={loadError.message}
              requestId={loadError.requestId}
              onRetry={() => {
                setLoading(true)
                refresh()
              }}
            />
          </div>
        ) : loading ? (
          <div className={styles.loadingPad}>
            <Skeleton lines={5} />
          </div>
        ) : users.length === 0 ? (
          <div className={styles.loadingPad}>
            <EmptyState
              title="暂无匹配成员"
              action={
                queryText || statusFilter !== 'all' || roleFilter ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setQueryText('')
                      setStatusFilter('all')
                      setRoleFilter('')
                      setOffset(0)
                    }}
                  >
                    重置筛选
                  </Button>
                ) : null
              }
            />
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>成员</th>
                  <th>编号</th>
                  <th>所属角色</th>
                  <th>状态</th>
                  <th>创建日期</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {users.map((item) => {
                  const name = item.display_name || item.username
                  const initial = name.slice(0, 1).toUpperCase()
                  const tone = toneForKey(item.username)
                  const isSelf = authUser?.id === item.id
                  const isSelected = selectedId === item.id

                  return (
                    <tr
                      key={item.id}
                      className={isSelected ? styles.rowSelected : undefined}
                      onClick={() => openInspector(item.id)}
                    >
                      <td>
                        <span
                          className={`${styles.rowSpine} ${DOT_CLASS[tone]}`}
                          aria-hidden="true"
                        />
                        <div className={styles.identityCell}>
                          <span
                            className={`${styles.monoAvatar} ${TONE_CLASS[tone]}`}
                            aria-hidden="true"
                          >
                            {initial}
                          </span>
                          <div>
                            <div className={styles.idPrimary}>{name}</div>
                            <div className={styles.idSub}>@{item.username}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={styles.codePill}>
                          {item.business_number}
                        </span>
                      </td>
                      <td>
                        <div className={styles.chipList}>
                          {item.roles.length === 0 ? (
                            <span className={styles.mutedText}>未分配</span>
                          ) : (
                            item.roles.map((rid) => {
                              const found = roleMap.get(rid)
                              const label = found
                                ? roleLabel(found)
                                : rid.slice(0, 8)
                              const chipTone = found?.builtin
                                ? styles.toneCobalt
                                : styles.toneViridian
                              return (
                                <span
                                  key={rid}
                                  className={`${styles.chip} ${chipTone}`}
                                >
                                  {label}
                                </span>
                              )
                            })
                          )}
                        </div>
                      </td>
                      <td>
                        <StatusBadge
                          tone={item.enabled ? 'success' : 'neutral'}
                          dot
                        >
                          {item.enabled ? '已启用' : '已停用'}
                        </StatusBadge>
                      </td>
                      <td className={styles.timeCell}>
                        {formatShortDate(item.created_at)}
                      </td>
                      <td onClick={(event) => event.stopPropagation()}>
                        <div className={styles.rowActions}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openInspector(item.id)}
                          >
                            详情
                          </Button>
                          {canStatus ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={
                                (isSelf && item.enabled) ||
                                busyAction === `status:${item.id}`
                              }
                              onClick={() => void handleToggleStatus(item)}
                            >
                              {item.enabled ? '停用' : '启用'}
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className={styles.tableFooter}>
          <span>共 {total} 条记录</span>
          <div className={styles.pagerBtns}>
            <Button
              variant="secondary"
              size="sm"
              disabled={offset === 0}
              onClick={() =>
                setOffset((prev) => Math.max(0, prev - PAGE_LIMIT))
              }
            >
              上一页
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={offset + PAGE_LIMIT >= total}
              onClick={() => setOffset((prev) => prev + PAGE_LIMIT)}
            >
              下一页
            </Button>
          </div>
        </div>
      </section>

      <Drawer
        open={Boolean(activeUser)}
        title={activeUser?.display_name || activeUser?.username || ''}
        subtitle={
          activeUser
            ? `@${activeUser.username} · ${activeUser.business_number}`
            : undefined
        }
        leading={
          activeUser ? (
            <span
              className={`${styles.monoAvatar} ${styles.monoAvatarLg} ${TONE_CLASS[toneForKey(activeUser.username)]}`}
              aria-hidden="true"
            >
              {(activeUser.display_name || activeUser.username)
                .slice(0, 1)
                .toUpperCase()}
            </span>
          ) : null
        }
        onClose={closeInspector}
        footer={
          activeUser ? (
            <>
              <div className={styles.pagerBtns}>
                {canUpdate ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    leadingIcon={Pencil}
                    onClick={() => setEditUser(activeUser)}
                  >
                    编辑
                  </Button>
                ) : null}
                {canReset ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    leadingIcon={KeyRound}
                    loading={busyAction === `reset:${activeUser.id}`}
                    onClick={() => void handleResetPassword(activeUser)}
                  >
                    重置密码
                  </Button>
                ) : null}
              </div>
              {canStatus ? (
                <Button
                  variant={activeUser.enabled ? 'danger' : 'vermilion'}
                  size="sm"
                  disabled={
                    authUser?.id === activeUser.id && activeUser.enabled
                  }
                  loading={busyAction === `status:${activeUser.id}`}
                  onClick={() => void handleToggleStatus(activeUser)}
                >
                  {activeUser.enabled ? '停用账号' : '启用账号'}
                </Button>
              ) : null}
            </>
          ) : null
        }
      >
        {activeUser ? (
          <>
            <div className={styles.kvGrid}>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>账号状态</div>
                <div className={styles.kvVal}>
                  <StatusBadge
                    tone={activeUser.enabled ? 'success' : 'neutral'}
                    dot
                  >
                    {activeUser.enabled ? '已启用' : '已停用'}
                  </StatusBadge>
                </div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>创建时间</div>
                <div className={`${styles.kvVal} ${styles.kvValMono}`}>
                  {formatShortTimestamp(activeUser.created_at)}
                </div>
              </div>
            </div>

            {credential && credential.userId === activeUser.id ? (
              <div className={styles.credCard} role="status">
                <div className={styles.credHead}>
                  <span>一次性恢复码（仅展示一次）</span>
                  <Button
                    variant="secondary"
                    size="sm"
                    leadingIcon={Copy}
                    onClick={() =>
                      void copyToClipboard(credential.code, '恢复码')
                    }
                  >
                    复制凭据
                  </Button>
                </div>
                <div className={styles.credCode}>{credential.code}</div>
                <div className={styles.credActions}>
                  <span>激活入口：/recover</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void copyToClipboard(recoverUrl, '激活链接')}
                  >
                    复制激活链接
                  </Button>
                </div>
              </div>
            ) : null}

            <div className={styles.drawerSection}>
              <div className={styles.sectionTitle}>
                <span>角色授权</span>
                <span className={styles.mutedText}>
                  {canAssign ? '点击切换' : '只读'}
                </span>
              </div>
              {roles.length === 0 ? (
                <span className={styles.mutedText}>暂无可展示角色</span>
              ) : (
                <div className={styles.checkGrid}>
                  {roles.map((role) => {
                    const checked = activeUser.roles.includes(role.id)
                    return (
                      <button
                        key={role.id}
                        type="button"
                        disabled={
                          !canAssign || busyAction === `role:${role.id}`
                        }
                        className={[
                          styles.checkPill,
                          checked ? styles.checkPillActive : '',
                          !canAssign ? styles.checkPillLocked : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() =>
                          void handleToggleRole(activeUser, role.id)
                        }
                      >
                        <span className={styles.checkMark} aria-hidden="true">
                          {checked ? <Check size={11} /> : null}
                        </span>
                        <span>{roleLabel(role)}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            <div className={styles.drawerSection}>
              <div className={styles.sectionTitle}>
                <span>最近登录</span>
              </div>
              {loginsLoading ? (
                <Skeleton lines={3} />
              ) : logins.length === 0 ? (
                <span className={styles.mutedText}>暂无登录记录</span>
              ) : (
                <div className={styles.timeline}>
                  {logins.slice(0, 8).map((entry) => (
                    <div key={entry.occurred_at} className={styles.timelineRow}>
                      <span>{formatShortTimestamp(entry.occurred_at)}</span>
                      <StatusBadge
                        tone={entry.success ? 'success' : 'failure'}
                        dot
                      >
                        {entry.success ? '成功' : '失败'}
                      </StatusBadge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : null}
      </Drawer>

      <Dialog
        open={createOpen}
        title="新建用户"
        onClose={() => setCreateOpen(false)}
      >
        <CreateUserForm
          onCancel={() => setCreateOpen(false)}
          onCreated={(created, code) => {
            setCreateOpen(false)
            setCredential({
              userId: created.id,
              username: created.username,
              code,
            })
            openInspector(created.id)
            toast(
              `已创建 ${created.display_name || created.username}`,
              'success',
            )
            refresh()
          }}
        />
      </Dialog>

      <Dialog
        open={Boolean(editUser)}
        title="编辑用户"
        onClose={() => setEditUser(null)}
      >
        {editUser ? (
          <EditUserForm
            key={editUser.id}
            user={editUser}
            onCancel={() => setEditUser(null)}
            onSaved={(updated) => {
              setEditUser(null)
              setSelectedDetail(updated)
              toast('用户信息已更新', 'success')
              refresh()
            }}
          />
        ) : null}
      </Dialog>
    </AccessWorkspace>
  )
}
