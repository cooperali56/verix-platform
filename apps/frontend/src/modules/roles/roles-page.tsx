import {
  ArrowUpRight,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  ShieldX,
  Users,
} from 'lucide-react'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { Link } from 'react-router-dom'

import {
  Button,
  Checkbox,
  ConfirmDialog,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  PageSection,
  Pagination,
  RowActionMenu,
  SearchInput,
  SegmentedFilter,
  Skeleton,
  StatusBadge,
  Surface,
  useToast,
  type DataColumn,
  type RowAction,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import {
  listPermissions,
  type PermissionDetails,
} from '@/modules/permissions/api'
import { isApiError } from '@/shared/api'
import { readSessionState, writeSessionState } from '@/shared/lib/session-state'
import { useApiResource } from '@/shared/hooks/use-api-resource'

import {
  createRole,
  deleteRole,
  getRoleUsers,
  queryRoles,
  roleLabel,
  setRoleStatus,
  updateRole,
  type RoleCatalog,
  type RoleDetails,
  type RoleMember,
} from './api'
import inspectorStyles from '@/modules/access/access-inspector.module.css'

import styles from './roles-page.module.css'

type StatusFilter = 'all' | 'enabled' | 'disabled'
type TypeFilter = 'all' | 'builtin' | 'custom'
const PAGE_SIZE = 20
const ROLES_STATE_KEY = 'verix-access-roles-state'
const DEFAULT_ROLES_STATE = {
  search: '',
  status: 'all' as StatusFilter,
  type: 'all' as TypeFilter,
  page: 1,
  pageSize: PAGE_SIZE,
}

type ConfirmState =
  | { kind: 'enable' | 'disable'; role: RoleDetails }
  | { kind: 'delete'; role: RoleDetails }
  | null

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value))
}

export type RolesPageProps = {
  onSelectRole?: (role: RoleDetails) => void
  selectedRoleId?: string
  initialSearch?: string
  autoSelect?: boolean
  onDataChanged?: () => void
}

export type RolesHandle = {
  editRole: (target: RoleDetails) => void
  toggleRoleStatus: (target: RoleDetails) => void
  removeRole: (target: RoleDetails) => void
}

export const RolesPage = forwardRef<RolesHandle, RolesPageProps>(
  function RolesPage(
    {
      onSelectRole,
      selectedRoleId,
      initialSearch = '',
      autoSelect = false,
      onDataChanged,
    }: RolesPageProps = {},
    ref,
  ) {
    const { state } = useAuth()
    const { toast } = useToast()
    const user = state.status === 'authenticated' ? state.user : null
    const canCreate = hasPermission(user, 'role:create')
    const canUpdate = hasPermission(user, 'role:update')
    const canDelete = hasPermission(user, 'role:delete')
    const canReadUsers = hasPermission(user, 'user:read')
    const stateKey = `${ROLES_STATE_KEY}:${user?.id ?? 'anonymous'}`

    const [initialState] = useState(() =>
      readSessionState(stateKey, DEFAULT_ROLES_STATE),
    )
    const hasInitialSearch = initialSearch.length > 0
    const [searchDraft, setSearchDraft] = useState(
      hasInitialSearch ? initialSearch : initialState.search,
    )
    const [search, setSearch] = useState(
      hasInitialSearch ? initialSearch : initialState.search,
    )
    const [statusFilter, setStatusFilter] = useState<StatusFilter>(
      hasInitialSearch ? 'all' : initialState.status,
    )
    const [typeFilter, setTypeFilter] = useState<TypeFilter>(
      hasInitialSearch ? 'all' : initialState.type,
    )
    const [page, setPage] = useState(
      hasInitialSearch ? 1 : Math.max(1, initialState.page),
    )
    const [pageSize, setPageSize] = useState(
      initialState.pageSize > 0 ? initialState.pageSize : PAGE_SIZE,
    )

    useEffect(() => {
      writeSessionState(stateKey, {
        search,
        status: statusFilter,
        type: typeFilter,
        page,
        pageSize,
      })
    }, [stateKey, search, statusFilter, typeFilter, page, pageSize])
    const [editor, setEditor] = useState<RoleDetails | 'create' | null>(null)
    const [detail, setDetail] = useState<RoleDetails | null>(null)
    const [confirm, setConfirm] = useState<ConfirmState>(null)
    const [confirmLoading, setConfirmLoading] = useState(false)
    const searchTimer = useRef<number | undefined>(undefined)

    useEffect(() => () => window.clearTimeout(searchTimer.current), [])

    const roles = useApiResource(
      `roles:${search}:${statusFilter}:${typeFilter}:${page}:${pageSize}`,
      (signal) =>
        queryRoles(
          {
            q: search,
            enabled:
              statusFilter === 'all' ? undefined : statusFilter === 'enabled',
            builtin:
              typeFilter === 'all' ? undefined : typeFilter === 'builtin',
            limit: pageSize,
            offset: (page - 1) * pageSize,
          },
          signal,
        ),
    )

    const items = useMemo(() => roles.data?.roles ?? [], [roles.data])
    const total = roles.status === 'success' ? roles.data.total : 0

    useEffect(() => {
      if (!autoSelect || !onSelectRole || selectedRoleId) return
      const first = items[0]
      if (first) onSelectRole(first)
    }, [autoSelect, items, onSelectRole, selectedRoleId])

    const permissionCatalog =
      roles.status === 'success' ? roles.data.permissions : []

    function refresh() {
      roles.reload()
      onDataChanged?.()
    }

    function applySearch(value = searchDraft) {
      const next = value.trim()
      if (next === search) return
      setSearch(next)
      setPage(1)
    }

    function scheduleSearch(value: string) {
      setSearchDraft(value)
      window.clearTimeout(searchTimer.current)
      searchTimer.current = window.setTimeout(() => applySearch(value), 350)
    }

    function selectStatus(value: StatusFilter) {
      setStatusFilter(value)
      setPage(1)
    }

    function selectType(value: TypeFilter) {
      setTypeFilter(value)
      setPage(1)
    }

    const columns: DataColumn<RoleDetails>[] = [
      {
        id: 'role',
        header: '角色',
        width: '27%',
        cell: (row) => (
          <div className={styles.roleIdentity}>
            <span
              className={styles.roleIcon}
              data-builtin={row.builtin}
              aria-hidden="true"
            >
              {row.builtin ? <ShieldCheck size={16} /> : <Shield size={16} />}
            </span>
            <div className={styles.roleCopy}>
              <strong>{roleLabel(row)}</strong>
              <span>{row.name}</span>
            </div>
          </div>
        ),
      },
      {
        id: 'type',
        header: '类型',
        width: '92px',
        cell: (row) => (
          <StatusBadge tone={row.builtin ? 'info' : 'neutral'}>
            {row.builtin ? '内置' : '自定义'}
          </StatusBadge>
        ),
      },
      {
        id: 'members',
        header: '关联用户',
        width: '96px',
        cell: (row) => (
          <button
            type="button"
            className={styles.countButton}
            onClick={() => setDetail(row)}
          >
            {row.user_count} 人
          </button>
        ),
      },
      {
        id: 'permissions',
        header: '权限项',
        width: '88px',
        cell: (row) => (
          <button
            type="button"
            className={styles.countButton}
            onClick={() => (row.builtin ? setDetail(row) : setEditor(row))}
          >
            {row.permission_count} 项
          </button>
        ),
      },
      {
        id: 'status',
        header: '状态',
        width: '84px',
        cell: (row) => (
          <StatusBadge tone={row.enabled ? 'success' : 'neutral'}>
            {row.enabled ? '启用' : '已停用'}
          </StatusBadge>
        ),
      },
      {
        id: 'created',
        header: '创建时间',
        width: '116px',
        cell: (row) => (
          <span className={styles.muted}>{formatDate(row.created_at)}</span>
        ),
      },
      {
        id: 'actions',
        header: '操作',
        width: '48px',
        cell: (row) => (
          <RowActionMenu
            label={`${roleLabel(row)} 操作`}
            actions={roleActions(row)}
          />
        ),
      },
    ]

    function roleActions(row: RoleDetails): RowAction[] {
      const actions: RowAction[] = [
        {
          id: 'detail',
          label: '查看详情',
          onSelect: () => (onSelectRole ? onSelectRole(row) : setDetail(row)),
        },
      ]
      if (canUpdate && !row.builtin) {
        actions.push(
          {
            id: 'edit',
            label: '编辑角色',
            onSelect: () => setEditor(row),
          },
          {
            id: 'permissions',
            label: '配置权限',
            onSelect: () => setEditor(row),
          },
          {
            id: 'status',
            label: row.enabled ? '停用角色' : '启用角色',
            tone: row.enabled ? 'danger' : 'default',
            onSelect: () =>
              setConfirm({
                kind: row.enabled ? 'disable' : 'enable',
                role: row,
              }),
          },
        )
      }
      if (canDelete && !row.builtin) {
        actions.push({
          id: 'delete',
          label: '删除角色',
          tone: 'danger',
          onSelect: () => setConfirm({ kind: 'delete', role: row }),
        })
      }
      return actions
    }

    async function handleConfirm() {
      if (!confirm || confirmLoading) return
      setConfirmLoading(true)
      try {
        if (confirm.kind === 'delete') {
          await deleteRole(confirm.role.id)
          toast({
            tone: 'success',
            title: '角色已删除',
            description: roleLabel(confirm.role),
          })
        } else {
          await setRoleStatus(confirm.role.id, confirm.kind === 'enable')
          toast({
            tone: 'success',
            title: confirm.kind === 'enable' ? '角色已启用' : '角色已停用',
            description: roleLabel(confirm.role),
          })
        }
        setConfirm(null)
        refresh()
      } catch (caught) {
        toast({
          tone: 'danger',
          title: '操作失败',
          description: isApiError(caught) ? caught.message : '请稍后重试。',
        })
      } finally {
        setConfirmLoading(false)
      }
    }

    useImperativeHandle(
      ref,
      () => ({
        editRole: (target) => setEditor(target),
        toggleRoleStatus: (target) =>
          setConfirm({
            kind: target.enabled ? 'disable' : 'enable',
            role: target,
          }),
        removeRole: (target) => setConfirm({ kind: 'delete', role: target }),
      }),
      [],
    )

    return (
      <>
        <Surface variant="open" className={styles.listSurface}>
          <PageSection title="角色列表">
            <DataToolbar
              actions={
                canCreate ? (
                  <Button
                    leadingIcon={Plus}
                    onClick={() => setEditor('create')}
                  >
                    新建角色
                  </Button>
                ) : undefined
              }
            >
              <SearchInput
                label="搜索角色"
                value={searchDraft}
                onChange={scheduleSearch}
                onSubmit={() => applySearch()}
                placeholder="角色名称、标识或编号"
              />
              <SegmentedFilter
                label="状态"
                value={statusFilter}
                onChange={selectStatus}
                options={[
                  { value: 'all', label: '全部' },
                  { value: 'enabled', label: '启用' },
                  { value: 'disabled', label: '已停用' },
                ]}
              />
              <select
                className={styles.select}
                aria-label="角色类型"
                value={typeFilter}
                onChange={(event) =>
                  selectType(event.target.value as TypeFilter)
                }
              >
                <option value="all">全部类型</option>
                <option value="builtin">内置角色</option>
                <option value="custom">自定义角色</option>
              </select>
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={RefreshCw}
                onClick={refresh}
              >
                刷新
              </Button>
            </DataToolbar>

            {roles.status === 'error' ? (
              isApiError(roles.error) && roles.error.status === 403 ? (
                <EmptyState
                  size="compact"
                  icon={ShieldX}
                  title="无权限查看角色"
                  description="当前账号缺少 role:read 权限。"
                />
              ) : (
                <ErrorState
                  title="角色列表加载失败"
                  description={roles.error.message}
                  onRetry={roles.reload}
                />
              )
            ) : (
              <>
                <DataTable
                  columns={columns}
                  rows={items}
                  rowKey={(row) => row.id}
                  caption="角色列表"
                  selectedKey={selectedRoleId}
                  onRowSelect={onSelectRole}
                  loading={roles.status === 'loading'}
                  emptyTitle="没有匹配的角色"
                  emptyDescription="调整搜索条件或创建第一个角色。"
                />
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  total={total}
                  onPageChange={(next) => setPage(next)}
                  onPageSizeChange={(next) => {
                    setPageSize(next)
                    setPage(1)
                  }}
                />
              </>
            )}
          </PageSection>
        </Surface>

        {editor ? (
          <RoleEditor
            key={editor === 'create' ? 'create' : editor.id}
            role={editor === 'create' ? undefined : editor}
            availablePermissions={permissionCatalog}
            protectedPermissions={
              roles.status === 'success' ? roles.data.protected_permissions : []
            }
            canReadPermissions={hasPermission(user, 'permission:read')}
            onClose={() => setEditor(null)}
            onSaved={(saved) => {
              setEditor(null)
              refresh()
              onSelectRole?.(saved)
              toast({ tone: 'success', title: '角色已保存' })
            }}
          />
        ) : null}

        {detail ? (
          <RoleDetailDrawer
            role={detail}
            canReadUsers={canReadUsers}
            onClose={() => setDetail(null)}
            onEdit={
              canUpdate && !detail.builtin
                ? () => {
                    setDetail(null)
                    setEditor(detail)
                  }
                : undefined
            }
          />
        ) : null}

        <ConfirmDialog
          open={Boolean(confirm)}
          title={
            confirm?.kind === 'delete'
              ? '删除角色'
              : confirm?.kind === 'enable'
                ? '启用角色'
                : '停用角色'
          }
          description={
            confirm
              ? confirm.kind === 'delete'
                ? `删除“${roleLabel(confirm.role)}”将移除其权限授权；有关联用户时服务端会拒绝。`
                : confirm.kind === 'enable'
                  ? `启用“${roleLabel(confirm.role)}”后，已有绑定将重新参与授权。`
                  : `停用“${roleLabel(confirm.role)}”后，关联用户将不再通过该角色获得权限，绑定关系保留。`
              : ''
          }
          confirmLabel={confirm?.kind === 'delete' ? '删除' : '确认'}
          tone="danger"
          loading={confirmLoading}
          onClose={() => {
            if (!confirmLoading) setConfirm(null)
          }}
          onConfirm={handleConfirm}
        />
      </>
    )
  },
)

function RoleEditor({
  role,
  availablePermissions,
  protectedPermissions,
  canReadPermissions,
  onClose,
  onSaved,
}: {
  role?: RoleDetails
  availablePermissions: RoleCatalog['permissions']
  protectedPermissions: RoleCatalog['protected_permissions']
  canReadPermissions: boolean
  onClose: () => void
  onSaved: (role: RoleDetails) => void
}) {
  const { toast } = useToast()
  const [name, setName] = useState(role?.name ?? '')
  const [displayName, setDisplayName] = useState(role?.display_name ?? '')
  const [description, setDescription] = useState(role?.description ?? '')
  const [selected, setSelected] = useState<string[]>(role?.permissions ?? [])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const catalog = useApiResource(
    'permission-catalog:roles',
    listPermissions,
    canReadPermissions,
  )
  const definitions: PermissionDetails[] =
    catalog.status === 'success'
      ? (catalog.data ?? [])
      : availablePermissions.map((code) => ({
          code,
          name: code,
          module: '权限',
          description: '',
          protected: protectedPermissions.includes(code),
          role_count: 0,
        }))
  const groups = definitions.reduce<Record<string, PermissionDetails[]>>(
    (result, permission) => {
      const list = result[permission.module] ?? []
      result[permission.module] = [...list, permission]
      return result
    },
    {},
  )

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const code = name.trim()
    if (!code) {
      setError('请输入角色标识。')
      return
    }
    if (role?.builtin) return
    setSubmitting(true)
    setError(null)
    try {
      const input = {
        name: code,
        display_name: displayName.trim() || code,
        description: description.trim() || null,
        permissions: selected,
      }
      const saved = role
        ? await updateRole(role.id, input)
        : await createRole(input)
      onSaved(saved)
    } catch (caught) {
      const message = isApiError(caught)
        ? caught.status === 409
          ? '角色标识已存在。'
          : caught.status === 403
            ? '当前账号不能配置这些权限。'
            : caught.message
        : '角色保存失败。'
      setError(message)
      toast({ tone: 'danger', title: '角色未保存', description: message })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Drawer
      open
      onClose={onClose}
      title={role ? '编辑角色' : '新建角色'}
      description={
        role
          ? '修改角色资料和权限授权；保存后关联用户的有效权限立即更新。'
          : '创建自定义角色并选择权限；权限变更会记录审计。'
      }
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            取消
          </Button>
          <Button type="submit" form="role-editor-form" loading={submitting}>
            保存角色
          </Button>
        </>
      }
    >
      <form
        id="role-editor-form"
        className={styles.form}
        onSubmit={handleSubmit}
      >
        {error ? <ErrorState title="无法保存角色" description={error} /> : null}
        <div className={styles.formGrid}>
          <FormField id="role-name" label="角色标识" required>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="例如 qa-lead"
              maxLength={80}
              disabled={Boolean(role)}
            />
          </FormField>
          <FormField id="role-display-name" label="显示名称">
            <Input
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="例如 测试负责人"
              maxLength={80}
            />
          </FormField>
        </div>
        <FormField id="role-description" label="角色描述">
          <textarea
            className={styles.textarea}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={255}
            rows={3}
            placeholder="说明角色用途及适用范围"
          />
        </FormField>
        <div className={styles.permissionHeading}>
          <div>
            <h3>权限配置</h3>
            <p>
              已选 {selected.length} / {definitions.length} 项
            </p>
          </div>
          {catalog.status === 'loading' ? (
            <Skeleton width={120} height={14} />
          ) : null}
        </div>
        {Object.entries(groups).map(([module, permissions]) => (
          <PermissionGroup
            key={module}
            module={module}
            permissions={permissions}
            selected={selected}
            onChange={setSelected}
          />
        ))}
      </form>
    </Drawer>
  )
}

function PermissionGroup({
  module,
  permissions,
  selected,
  onChange,
}: {
  module: string
  permissions: PermissionDetails[]
  selected: string[]
  onChange: (next: string[]) => void
}) {
  const groupRef = useRef<HTMLInputElement>(null)
  const selectable = permissions.filter((permission) => !permission.protected)
  const selectableSelected = selectable.filter((permission) =>
    selected.includes(String(permission.code)),
  ).length
  const all = selectable.length > 0 && selectableSelected === selectable.length
  const some = selectableSelected > 0 && !all
  useEffect(() => {
    if (groupRef.current) groupRef.current.indeterminate = some
  }, [some])

  function toggleGroup(checked: boolean) {
    const codes = permissions
      .filter((permission) => !permission.protected)
      .map((permission) => String(permission.code))
    onChange(
      checked
        ? [...new Set([...selected, ...codes])]
        : selected.filter((code) => !codes.includes(code)),
    )
  }

  function togglePermission(code: string, checked: boolean) {
    onChange(
      checked
        ? [...new Set([...selected, code])]
        : selected.filter((item) => item !== code),
    )
  }

  return (
    <fieldset className={styles.permissionGroup}>
      <legend>
        <label className={styles.groupLabel}>
          <input
            ref={groupRef}
            type="checkbox"
            checked={all}
            onChange={(event) => toggleGroup(event.target.checked)}
          />
          <span>{module}</span>
          <span className={styles.groupCount}>
            {selectableSelected} / {selectable.length}
          </span>
        </label>
      </legend>
      <div className={styles.permissionOptions}>
        {permissions.map((permission) => (
          <Checkbox
            key={permission.code}
            label={permission.name}
            description={`${permission.code}${permission.protected ? ' · 受保护' : ''}`}
            checked={selected.includes(permission.code)}
            onChange={(event) =>
              togglePermission(permission.code, event.target.checked)
            }
          />
        ))}
      </div>
    </fieldset>
  )
}

export function RoleDetailPanel({
  role,
  canReadUsers,
  permissions,
  onConfigure,
}: {
  role: RoleDetails
  canReadUsers: boolean
  permissions?: PermissionDetails[]
  onConfigure?: () => void
}) {
  const users = useApiResource(
    `role-users:${role.id}`,
    (signal) => getRoleUsers(role.id, signal),
    canReadUsers,
  )
  const granted = new Set(role.permissions)
  const distribution = (permissions ?? [])
    .reduce<string[]>((modules, permission) => {
      if (!modules.includes(permission.module)) modules.push(permission.module)
      return modules
    }, [])
    .map((module) => {
      const modulePermissions = (permissions ?? []).filter(
        (permission) => permission.module === module,
      )
      return {
        module,
        total: modulePermissions.length,
        granted: modulePermissions.filter((permission) =>
          granted.has(permission.code),
        ).length,
      }
    })
    .filter((item) => item.granted > 0)

  function moduleTone(module: string) {
    if (module === '用户与权限') return 'intelligence'
    if (module === '系统设置') return 'information'
    if (module === '审计') return 'warning'
    if (module === '任务') return 'success'
    return 'neutral'
  }

  return (
    <>
      <div className={inspectorStyles.identity}>
        <span
          className={inspectorStyles.avatar}
          data-tone={role.builtin ? 'intelligence' : 'information'}
          aria-hidden="true"
        >
          {role.builtin ? (
            <ShieldCheck size={24} aria-hidden="true" />
          ) : (
            <Shield size={24} aria-hidden="true" />
          )}
        </span>
        <div className={inspectorStyles.identityCopy}>
          <h2 className={inspectorStyles.title}>{roleLabel(role)}</h2>
          <span className={inspectorStyles.code}>{role.name}</span>
        </div>
      </div>

      <div className={inspectorStyles.lines}>
        <div className={inspectorStyles.line}>
          <span className={inspectorStyles.lineLabel}>标识</span>
          <span className={inspectorStyles.lineValue}>{role.name}</span>
        </div>
        <div className={inspectorStyles.line}>
          <span className={inspectorStyles.lineLabel}>类型</span>
          <span className={inspectorStyles.lineValue}>
            <StatusBadge tone={role.builtin ? 'intelligence' : 'neutral'}>
              {role.builtin ? '内置' : '自定义'}
            </StatusBadge>
          </span>
        </div>
        <div className={inspectorStyles.line}>
          <span className={inspectorStyles.lineLabel}>状态</span>
          <span className={inspectorStyles.lineValue}>
            <StatusBadge tone={role.enabled ? 'success' : 'neutral'}>
              {role.enabled ? '启用' : '已停用'}
            </StatusBadge>
          </span>
        </div>
        <div className={inspectorStyles.line}>
          <span className={inspectorStyles.lineLabel}>业务编号</span>
          <span className={inspectorStyles.lineValue}>
            {role.business_number}
          </span>
        </div>
      </div>

      {role.description ? (
        <p className={inspectorStyles.description}>{role.description}</p>
      ) : null}

      <section className={inspectorStyles.section}>
        <div className={inspectorStyles.sectionHead}>
          <h3 className={inspectorStyles.sectionTitle}>关联用户</h3>
          <StatusBadge tone="info">{role.user_count} 个</StatusBadge>
        </div>
        {!canReadUsers ? (
          <p className={inspectorStyles.emptyRelation}>
            当前账号缺少 user:read，无法查看用户明细。
          </p>
        ) : users.status === 'loading' ? (
          <Skeleton lines={3} />
        ) : users.status === 'error' ? (
          <p className={inspectorStyles.emptyRelation}>用户明细加载失败。</p>
        ) : (users.data ?? []).length === 0 ? (
          <p className={inspectorStyles.emptyRelation}>尚未分配该角色。</p>
        ) : (
          <div className={inspectorStyles.relations}>
            {(users.data ?? []).map((member: RoleMember) => (
              <Link
                key={member.id}
                className={inspectorStyles.relation}
                to={`/app/settings/users?q=${encodeURIComponent(member.username)}&focus=1`}
              >
                <span className={inspectorStyles.relationMain}>
                  <span
                    className={inspectorStyles.relationIcon}
                    data-tone="information"
                  >
                    <Users size={14} aria-hidden="true" />
                  </span>
                  <span className={inspectorStyles.relationCopy}>
                    <span className={inspectorStyles.relationLabel}>
                      {member.display_name || member.username}
                    </span>
                    <span className={inspectorStyles.relationMeta}>
                      {member.business_number}
                    </span>
                  </span>
                </span>
                <ArrowUpRight
                  size={14}
                  className={inspectorStyles.relationArrow}
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className={inspectorStyles.section}>
        <div className={inspectorStyles.sectionHead}>
          <h3 className={inspectorStyles.sectionTitle}>已授予权限</h3>
          <strong className={inspectorStyles.grantCount}>
            {role.permissions.length}
          </strong>
        </div>
        {role.permissions.length === 0 ? (
          <p className={inspectorStyles.emptyRelation}>暂未授予权限。</p>
        ) : distribution.length > 0 ? (
          distribution.map((item) => (
            <div
              key={item.module}
              className={inspectorStyles.moduleRow}
              data-tone={moduleTone(item.module)}
            >
              <span>{item.module}</span>
              <span className={inspectorStyles.moduleValue}>
                <span className={inspectorStyles.bar}>
                  <span
                    style={{
                      width: `${(item.granted / item.total) * 100}%`,
                      background: 'var(--tone)',
                    }}
                  />
                </span>
                <span className={inspectorStyles.moduleCount}>
                  {item.granted}
                </span>
              </span>
            </div>
          ))
        ) : (
          <div className={inspectorStyles.relations}>
            {role.permissions.map((permission) => (
              <span key={permission} className={inspectorStyles.code}>
                {permission}
              </span>
            ))}
          </div>
        )}
        {onConfigure ? (
          <Button variant="secondary" size="sm" onClick={onConfigure}>
            配置权限
          </Button>
        ) : null}
      </section>
    </>
  )
}
function RoleDetailDrawer({
  role,
  canReadUsers,
  onClose,
  onEdit,
}: {
  role: RoleDetails
  canReadUsers: boolean
  onClose: () => void
  onEdit?: () => void
}) {
  return (
    <Drawer
      open
      onClose={onClose}
      title="角色详情"
      description={roleLabel(role)}
      size="md"
      footer={
        onEdit ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              关闭
            </Button>
            <Button onClick={onEdit}>编辑角色</Button>
          </>
        ) : undefined
      }
    >
      <RoleDetailPanel role={role} canReadUsers={canReadUsers} />
    </Drawer>
  )
}
