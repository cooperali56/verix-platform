import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react'
import { Check, Lock, Plus, Search, Trash2 } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'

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
  permissionModuleLabel,
  toneForKey,
  toneForPermissionModule,
  type MineralTone,
} from '@/modules/access/access-tones'
import { AccessWorkspace } from '@/modules/access/access-workspace'
import styles from '@/modules/access/access-workspace.module.css'
import { hasPermission, useAuth } from '@/modules/auth'
import {
  listPermissions,
  type PermissionDetails,
} from '@/modules/permissions/api'
import { isApiError, userMessage } from '@/shared/api/errors'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  createRole,
  deleteRole,
  getRoleUsers,
  queryRoles,
  roleLabel,
  setRoleStatus,
  updateRole,
  type Permission,
  type RoleCatalog,
  type RoleDetails,
  type RoleMember,
} from './api'

type RoleTypeFilter = 'all' | 'builtin' | 'custom'
type RoleViewMode = 'grid' | 'table'

const PAGE_LIMIT = 24

const TYPE_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'builtin', label: '系统内置' },
  { value: 'custom', label: '自定义' },
] as const

const VIEW_OPTIONS = [
  { value: 'grid', label: '卡片' },
  { value: 'table', label: '列表' },
] as const

const DOT_CLASS: Record<MineralTone, string> = {
  vermilion: styles.dotVermilion ?? '',
  cobalt: styles.dotCobalt ?? '',
  viridian: styles.dotViridian ?? '',
  marigold: styles.dotMarigold ?? '',
  berry: styles.dotBerry ?? '',
}

type PermissionGroup = {
  module: string
  label: string
  tone: MineralTone
  items: { code: Permission; name: string }[]
}

function buildPermissionGroups(
  allCodes: Permission[],
  details: PermissionDetails[],
): PermissionGroup[] {
  const detailMap = new Map(details.map((item) => [item.code, item]))
  const grouped = new Map<string, PermissionGroup>()

  for (const code of allCodes) {
    const info = detailMap.get(code)
    const rawMod = info?.module ?? code.split(':')[0] ?? 'system'
    const label = permissionModuleLabel(rawMod)
    const existing = grouped.get(label)
    const entry = { code, name: info?.name ?? code }
    if (existing) {
      existing.items.push(entry)
    } else {
      grouped.set(label, {
        module: rawMod,
        label,
        tone: toneForPermissionModule(rawMod),
        items: [entry],
      })
    }
  }
  return Array.from(grouped.values())
}

function RoleEditorBody({
  role,
  groups,
  protectedPermissions,
  members,
  membersLoading,
  canEdit,
  onOpenUser,
  onSave,
}: {
  role: RoleDetails | null
  groups: PermissionGroup[]
  protectedPermissions: Set<Permission>
  members: RoleMember[]
  membersLoading: boolean
  canEdit: boolean
  onOpenUser: (userId: string) => void
  onSave: (payload: {
    name: string
    display_name: string | null
    description: string | null
    permissions: Permission[]
  }) => Promise<void>
}) {
  const { toast } = useToast()
  const [name, setName] = useState(role?.name ?? '')
  const [displayName, setDisplayName] = useState(role?.display_name ?? '')
  const [description, setDescription] = useState(role?.description ?? '')
  const [selectedPerms, setSelectedPerms] = useState<Permission[]>(
    role?.permissions ?? [],
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedSet = useMemo(() => new Set(selectedPerms), [selectedPerms])

  function togglePerm(code: Permission) {
    if (!canEdit) return
    const locked = Boolean(
      role?.builtin &&
      protectedPermissions.has(code) &&
      role.permissions.includes(code),
    )
    if (locked) {
      toast('系统内置受保护权限不可移除', 'error')
      return
    }
    setSelectedPerms((prev) =>
      prev.includes(code)
        ? prev.filter((item) => item !== code)
        : [...prev, code],
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanName = name.trim()
    if (!cleanName) {
      setError('请输入角色标识。')
      return
    }
    setError(null)
    setSaving(true)
    try {
      await onSave({
        name: cleanName,
        display_name: displayName.trim() || null,
        description: description.trim() || null,
        permissions: selectedPerms,
      })
    } catch (caught) {
      setError(userMessage(caught, '保存角色失败。'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      id="role-editor-form"
      className={styles.formStack}
      onSubmit={handleSubmit}
      noValidate
    >
      <Input
        label="角色标识"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="例如 release_manager"
        disabled={!canEdit || Boolean(role?.builtin) || saving}
        error={error ?? undefined}
      />
      <Input
        label="显示名称"
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        placeholder="例如 发布负责人"
        disabled={!canEdit || saving}
      />
      <div className={styles.textareaField}>
        <label className={styles.textareaLabel} htmlFor="role-desc-input">
          说明
        </label>
        <textarea
          id="role-desc-input"
          className={styles.textarea}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          disabled={!canEdit || saving}
          maxLength={300}
        />
      </div>

      {role ? (
        <div className={styles.drawerSection}>
          <div className={styles.sectionTitle}>
            <span>关联成员 ({members.length})</span>
          </div>
          {membersLoading ? (
            <Skeleton lines={2} />
          ) : members.length === 0 ? (
            <span className={styles.mutedText}>暂无成员</span>
          ) : (
            <div className={styles.checkGrid}>
              {members.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  className={styles.checkPill}
                  onClick={() => onOpenUser(member.id)}
                >
                  <span>{member.display_name || member.username}</span>
                  <span className={styles.mutedText}>@{member.username}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <div className={styles.drawerSection}>
        <div className={styles.sectionTitle}>
          <span>权限矩阵</span>
          <span className={styles.mutedText}>{selectedPerms.length} 项</span>
        </div>
        {groups.map((group) => (
          <div key={group.label} className={styles.matrixGroup}>
            <div className={styles.matrixGroupHead}>
              <span className={styles.permModLeft}>
                <span
                  className={`${styles.swatchDot} ${DOT_CLASS[group.tone]}`}
                />
                <span>{group.label}</span>
              </span>
              <span className={styles.mutedText}>
                {
                  group.items.filter((item) => selectedSet.has(item.code))
                    .length
                }{' '}
                / {group.items.length}
              </span>
            </div>
            <div className={styles.checkGrid}>
              {group.items.map((item) => {
                const checked = selectedSet.has(item.code)
                const locked = Boolean(
                  role?.builtin &&
                  protectedPermissions.has(item.code) &&
                  role.permissions.includes(item.code),
                )
                return (
                  <button
                    key={item.code}
                    type="button"
                    disabled={!canEdit || saving}
                    className={[
                      styles.checkPill,
                      checked ? styles.checkPillActive : '',
                      locked || !canEdit ? styles.checkPillLocked : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    title={item.code}
                    onClick={() => togglePerm(item.code)}
                  >
                    <span className={styles.checkMark} aria-hidden="true">
                      {locked ? (
                        <Lock size={10} />
                      ) : checked ? (
                        <Check size={11} />
                      ) : null}
                    </span>
                    <span>{item.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </form>
  )
}

export function RolesPage() {
  useDocumentTitle('角色管理 · VERIX')
  const navigate = useNavigate()
  const { state } = useAuth()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const authUser = state.status === 'authenticated' ? state.user : null
  const canCreate = hasPermission(authUser, 'role:create')
  const canUpdate = hasPermission(authUser, 'role:update')
  const canDelete = hasPermission(authUser, 'role:delete')
  const canReadPermissions = hasPermission(authUser, 'permission:read')

  const [queryText, setQueryText] = useState('')
  const [typeFilter, setTypeFilter] = useState<RoleTypeFilter>('all')
  const [viewMode, setViewMode] = useState<RoleViewMode>('grid')
  const [offset, setOffset] = useState(0)
  const [reloadTick, setReloadTick] = useState(0)

  const [catalog, setCatalog] = useState<RoleCatalog | null>(null)
  const [permDetails, setPermDetails] = useState<PermissionDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<{
    message: string
    requestId?: string
  } | null>(null)

  const [selectedId, setSelectedId] = useState<string | null>(() =>
    searchParams.get('role'),
  )
  const [createMode, setCreateMode] = useState(false)
  const [members, setMembers] = useState<RoleMember[]>([])
  const [membersLoading, setMembersLoading] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<RoleDetails | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(() => {
    setReloadTick((tick) => tick + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const builtin = typeFilter === 'all' ? undefined : typeFilter === 'builtin'
    queryRoles(
      { q: queryText.trim(), builtin, limit: PAGE_LIMIT, offset },
      controller.signal,
    )
      .then((result) => {
        setCatalog(result)
        setLoadError(null)
        setLoading(false)
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return
        setLoadError({
          message: userMessage(caught, '无法加载角色列表。'),
          requestId: isApiError(caught) ? caught.requestId : undefined,
        })
        setLoading(false)
      })
    return () => controller.abort()
  }, [offset, queryText, reloadTick, typeFilter])

  useEffect(() => {
    if (!canReadPermissions) return
    const controller = new AbortController()
    listPermissions(controller.signal)
      .then((list) => setPermDetails(list))
      .catch(() => {
        // Fallback to raw permission codes if permission catalog unavailable.
      })
    return () => controller.abort()
  }, [canReadPermissions])

  useEffect(() => {
    if (!selectedId) return
    const controller = new AbortController()
    getRoleUsers(selectedId, controller.signal)
      .then((list) => {
        setMembers(list)
        setMembersLoading(false)
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setMembers([])
        setMembersLoading(false)
      })
    return () => controller.abort()
  }, [reloadTick, selectedId])

  const roles = useMemo(() => catalog?.roles ?? [], [catalog?.roles])
  const stats = catalog?.stats ?? { total: 0, enabled: 0, builtin: 0 }
  const totalPermissions = catalog?.permissions.length ?? 0
  const customCount = Math.max(0, stats.total - stats.builtin)
  const enabledPct =
    stats.total > 0 ? Math.round((stats.enabled / stats.total) * 100) : 0

  const activeRole = useMemo(
    () =>
      selectedId
        ? (roles.find((item) => item.id === selectedId) ?? null)
        : null,
    [roles, selectedId],
  )

  const protectedSet = useMemo(
    () => new Set<Permission>(catalog?.protected_permissions ?? []),
    [catalog?.protected_permissions],
  )

  const permissionGroups = useMemo(
    () => buildPermissionGroups(catalog?.permissions ?? [], permDetails),
    [catalog?.permissions, permDetails],
  )

  function openRole(id: string) {
    setCreateMode(false)
    setSelectedId(id)
    setMembersLoading(true)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('role', id)
      return next
    })
  }

  function closeDrawer() {
    setCreateMode(false)
    setSelectedId(null)
    setMembers([])
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('role')
      return next
    })
  }

  async function handleToggleStatus(role: RoleDetails) {
    setBusy(true)
    try {
      await setRoleStatus(role.id, !role.enabled)
      toast(`${roleLabel(role)} 已${role.enabled ? '停用' : '启用'}`, 'success')
      refresh()
    } catch (caught) {
      toast(userMessage(caught, '更新角色状态失败。'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    setBusy(true)
    try {
      await deleteRole(deleteTarget.id)
      toast(`已删除角色「${roleLabel(deleteTarget)}」`, 'success')
      setDeleteTarget(null)
      closeDrawer()
      refresh()
    } catch (caught) {
      toast(userMessage(caught, '删除角色失败。'), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AccessWorkspace
      activeTab="roles"
      actions={
        canCreate ? (
          <Button
            variant="vermilion"
            leadingIcon={Plus}
            onClick={() => {
              setSelectedId(null)
              setCreateMode(true)
            }}
          >
            新建角色
          </Button>
        ) : null
      }
    >
      <section className={styles.metricStrip} aria-label="角色概览">
        <div className={`${styles.metricCard} ${styles.metricCardInk}`}>
          <div className={styles.metricTop}>
            <span className={styles.metricLabel}>
              <span className={`${styles.swatchDot} ${styles.dotInkSuccess}`} />
              生效角色
            </span>
            <span className={`${styles.metricPill} ${styles.pillInk}`}>
              {enabledPct}%
            </span>
          </div>
          <div className={styles.metricValueRow}>
            <span className={styles.metricValue}>
              {stats.enabled}
              <span className={styles.metricDenom}> / {stats.total}</span>
            </span>
          </div>
          <div className={styles.metricTrack}>
            <div
              className={`${styles.metricFill} ${styles.dotInkSuccess}`}
              style={{ width: `${enabledPct}%` }}
            />
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricTop}>
            <span className={styles.metricLabel}>
              <span className={`${styles.swatchDot} ${styles.dotCobalt}`} />
              系统内置
            </span>
          </div>
          <div className={styles.metricValueRow}>
            <span className={styles.metricValue}>{stats.builtin}</span>
            <span className={`${styles.metricPill} ${styles.toneCobalt}`}>
              受保护
            </span>
          </div>
          <div className={styles.metricTrack}>
            <div
              className={`${styles.metricFill} ${styles.dotCobalt}`}
              style={{
                width: `${stats.total ? Math.round((stats.builtin / stats.total) * 100) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricTop}>
            <span className={styles.metricLabel}>
              <span className={`${styles.swatchDot} ${styles.dotViridian}`} />
              自定义角色
            </span>
          </div>
          <div className={styles.metricValueRow}>
            <span className={styles.metricValue}>{customCount}</span>
            <span className={`${styles.metricPill} ${styles.toneViridian}`}>
              可编排
            </span>
          </div>
          <div className={styles.metricTrack}>
            <div
              className={`${styles.metricFill} ${styles.dotViridian}`}
              style={{
                width: `${stats.total ? Math.round((customCount / stats.total) * 100) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricTop}>
            <span className={styles.metricLabel}>
              <span className={`${styles.swatchDot} ${styles.dotVermilion}`} />
              可授权限点
            </span>
          </div>
          <div className={styles.metricValueRow}>
            <span className={styles.metricValue}>{totalPermissions}</span>
            <span className={`${styles.metricPill} ${styles.toneVermilion}`}>
              {permissionGroups.length} 个域
            </span>
          </div>
          <div className={styles.metricTrack}>
            <div
              className={`${styles.metricFill} ${styles.dotVermilion}`}
              style={{ width: totalPermissions > 0 ? '100%' : '0%' }}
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
                placeholder="搜索角色名称或标识"
                aria-label="搜索角色"
                value={queryText}
                onChange={(event) => {
                  setQueryText(event.target.value)
                  setOffset(0)
                }}
              />
            </div>

            <SegmentedControl
              size="sm"
              ariaLabel="按角色类型筛选"
              options={TYPE_OPTIONS}
              value={typeFilter}
              onChange={(next) => {
                setTypeFilter(next)
                setOffset(0)
              }}
            />
          </div>

          <SegmentedControl
            size="sm"
            ariaLabel="切换角色视图"
            options={VIEW_OPTIONS}
            value={viewMode}
            onChange={setViewMode}
          />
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
        ) : roles.length === 0 ? (
          <div className={styles.loadingPad}>
            <EmptyState title="暂无匹配角色" />
          </div>
        ) : viewMode === 'grid' ? (
          <div className={styles.rolesGrid}>
            {roles.map((role) => {
              const tone = toneForKey(role.name)
              const permPct =
                totalPermissions > 0
                  ? Math.round((role.permission_count / totalPermissions) * 100)
                  : 0
              const isSelected = selectedId === role.id

              return (
                <button
                  key={role.id}
                  type="button"
                  className={[
                    styles.roleCard,
                    isSelected ? styles.roleCardSelected : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => openRole(role.id)}
                >
                  <span
                    className={`${styles.roleCardTopBar} ${DOT_CLASS[tone]}`}
                    aria-hidden="true"
                  />
                  <div className={styles.roleCardHead}>
                    <div>
                      <div className={styles.roleCardTitle}>
                        {roleLabel(role)}
                      </div>
                      <div className={styles.idSub}>
                        {role.business_number} · {role.name}
                      </div>
                    </div>
                    <StatusBadge
                      tone={role.enabled ? 'success' : 'neutral'}
                      dot
                    >
                      {role.enabled ? '启用' : '停用'}
                    </StatusBadge>
                  </div>

                  <div className={styles.roleCardMetrics}>
                    <div>
                      <div className={styles.miniStatLabel}>关联成员</div>
                      <div className={styles.miniStatVal}>
                        {role.user_count}
                      </div>
                    </div>
                    <div>
                      <div className={styles.miniStatLabel}>已授权限</div>
                      <div className={styles.miniStatVal}>
                        {role.permission_count}
                        <span className={styles.metricDenomLight}>
                          {' '}
                          / {totalPermissions}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className={styles.metricTrack}>
                    <div
                      className={`${styles.metricFill} ${DOT_CLASS[tone]}`}
                      style={{ width: `${permPct}%` }}
                    />
                  </div>

                  <div className={styles.roleCardFoot}>
                    <span
                      className={`${styles.chip} ${role.builtin ? styles.toneCobalt : styles.toneViridian}`}
                    >
                      {role.builtin ? '系统内置' : '自定义'}
                    </span>
                    <span className={styles.roleCardHint}>配置权限 →</span>
                  </div>
                </button>
              )
            })}
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>角色</th>
                  <th>编号</th>
                  <th>类型</th>
                  <th>成员</th>
                  <th>权限数</th>
                  <th>状态</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((role) => {
                  const tone = toneForKey(role.name)
                  return (
                    <tr
                      key={role.id}
                      className={
                        selectedId === role.id ? styles.rowSelected : undefined
                      }
                      onClick={() => openRole(role.id)}
                    >
                      <td>
                        <span
                          className={`${styles.rowSpine} ${DOT_CLASS[tone]}`}
                          aria-hidden="true"
                        />
                        <div className={styles.idPrimary}>
                          {roleLabel(role)}
                        </div>
                        <div className={styles.idSub}>{role.name}</div>
                      </td>
                      <td>
                        <span className={styles.codePill}>
                          {role.business_number}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`${styles.chip} ${role.builtin ? styles.toneCobalt : styles.toneViridian}`}
                        >
                          {role.builtin ? '系统内置' : '自定义'}
                        </span>
                      </td>
                      <td className={styles.timeCell}>{role.user_count}</td>
                      <td className={styles.timeCell}>
                        {role.permission_count}
                      </td>
                      <td>
                        <StatusBadge
                          tone={role.enabled ? 'success' : 'neutral'}
                          dot
                        >
                          {role.enabled ? '已启用' : '已停用'}
                        </StatusBadge>
                      </td>
                      <td onClick={(event) => event.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openRole(role.id)}
                        >
                          配置
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className={styles.tableFooter}>
          <span>共 {catalog?.total ?? 0} 个角色</span>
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
              disabled={offset + PAGE_LIMIT >= (catalog?.total ?? 0)}
              onClick={() => setOffset((prev) => prev + PAGE_LIMIT)}
            >
              下一页
            </Button>
          </div>
        </div>
      </section>

      <Drawer
        open={createMode || Boolean(activeRole)}
        wide
        title={
          createMode ? '新建角色' : activeRole ? roleLabel(activeRole) : ''
        }
        subtitle={
          activeRole
            ? `${activeRole.business_number} · ${activeRole.name}`
            : undefined
        }
        badge={
          activeRole ? (
            <span
              className={`${styles.chip} ${activeRole.builtin ? styles.toneCobalt : styles.toneViridian}`}
            >
              {activeRole.builtin ? '系统内置' : '自定义'}
            </span>
          ) : null
        }
        onClose={closeDrawer}
        footer={
          createMode ? (
            <>
              <Button variant="secondary" size="sm" onClick={closeDrawer}>
                取消
              </Button>
              <Button
                type="submit"
                form="role-editor-form"
                variant="vermilion"
                size="sm"
              >
                创建角色
              </Button>
            </>
          ) : activeRole ? (
            <>
              <div className={styles.pagerBtns}>
                {canUpdate ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleToggleStatus(activeRole)}
                  >
                    {activeRole.enabled ? '停用角色' : '启用角色'}
                  </Button>
                ) : null}
                {canDelete && !activeRole.builtin ? (
                  <Button
                    variant="danger"
                    size="sm"
                    leadingIcon={Trash2}
                    disabled={busy}
                    onClick={() => setDeleteTarget(activeRole)}
                  >
                    删除
                  </Button>
                ) : null}
              </div>
              {canUpdate ? (
                <Button
                  type="submit"
                  form="role-editor-form"
                  variant="vermilion"
                  size="sm"
                >
                  保存配置
                </Button>
              ) : null}
            </>
          ) : null
        }
      >
        {createMode || activeRole ? (
          <RoleEditorBody
            key={createMode ? 'new-role' : activeRole?.id}
            role={createMode ? null : activeRole}
            groups={permissionGroups}
            protectedPermissions={protectedSet}
            members={members}
            membersLoading={membersLoading}
            canEdit={createMode ? canCreate : canUpdate}
            onOpenUser={(userId) =>
              navigate(`/app/settings/users?user=${encodeURIComponent(userId)}`)
            }
            onSave={async (payload) => {
              if (createMode) {
                const created = await createRole(payload)
                toast(`已创建角色「${roleLabel(created)}」`, 'success')
                refresh()
                openRole(created.id)
              } else if (activeRole) {
                await updateRole(activeRole.id, payload)
                toast('角色配置已保存', 'success')
                refresh()
              }
            }}
          />
        ) : null}
      </Drawer>

      <Dialog
        open={Boolean(deleteTarget)}
        title="删除角色"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeleteTarget(null)}
              disabled={busy}
            >
              取消
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={busy}
              onClick={() => void handleConfirmDelete()}
            >
              确认删除
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          确定要删除角色{' '}
          <strong>{deleteTarget ? roleLabel(deleteTarget) : ''}</strong>{' '}
          吗？删除后关联成员将不再拥有该角色授予的权限。
        </p>
      </Dialog>
    </AccessWorkspace>
  )
}
