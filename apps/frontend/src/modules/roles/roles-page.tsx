import {
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  ShieldX,
  Users,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'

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
  ManagementPage,
  Metric,
  MetricOverview,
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
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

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
import styles from './roles-page.module.css'

type StatusFilter = 'all' | 'enabled' | 'disabled'
type TypeFilter = 'all' | 'builtin' | 'custom'
const PAGE_SIZE = 20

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

export function RolesPage() {
  useDocumentTitle('角色管理 · VERIX')
  const { state } = useAuth()
  const { toast } = useToast()
  const user = state.status === 'authenticated' ? state.user : null
  const canCreate = hasPermission(user, 'role:create')
  const canUpdate = hasPermission(user, 'role:update')
  const canDelete = hasPermission(user, 'role:delete')
  const canReadUsers = hasPermission(user, 'user:read')

  const [searchDraft, setSearchDraft] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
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
          builtin: typeFilter === 'all' ? undefined : typeFilter === 'builtin',
          limit: pageSize,
          offset: (page - 1) * pageSize,
        },
        signal,
      ),
  )

  const items = roles.status === 'success' ? roles.data.roles : []
  const stats = roles.status === 'success' ? roles.data.stats : null
  const total = roles.status === 'success' ? roles.data.total : 0
  const permissionCatalog =
    roles.status === 'success' ? roles.data.permissions : []

  function refresh() {
    roles.reload()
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
          <span className={styles.roleIcon} aria-hidden="true">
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
      id: 'number',
      header: '编号',
      width: '126px',
      cell: (row) => <code className={styles.mono}>{row.business_number}</code>,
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
        onSelect: () => setDetail(row),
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
            setConfirm({ kind: row.enabled ? 'disable' : 'enable', role: row }),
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
      roles.reload()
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

  return (
    <ManagementPage
      title="角色管理"
      description="管理角色及其权限授权，统一控制用户可访问的功能。"
      actions={
        canCreate ? (
          <Button leadingIcon={Plus} onClick={() => setEditor('create')}>
            新建角色
          </Button>
        ) : null
      }
      metrics={
        <MetricOverview>
          <Surface variant="feature" className={styles.featureMetric}>
            <Metric
              tone="feature"
              label="角色总数"
              value={stats?.total ?? '—'}
              hint="全部已登记角色"
              icon={Users}
              loading={roles.status === 'loading'}
            />
          </Surface>
          <Surface variant="standard" className={styles.metricModule}>
            <Metric
              label="启用角色"
              value={stats?.enabled ?? '—'}
              hint="可参与有效授权"
              icon={ShieldCheck}
              iconTone="info"
              loading={roles.status === 'loading'}
            />
          </Surface>
          <Surface variant="standard" className={styles.metricModule}>
            <Metric
              label="内置角色"
              value={stats?.builtin ?? '—'}
              hint="由系统维护"
              icon={Shield}
              loading={roles.status === 'loading'}
            />
          </Surface>
        </MetricOverview>
      }
    >
      <Surface className={styles.listSurface}>
        <PageSection title="角色列表">
          <DataToolbar>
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
              onChange={(event) => selectType(event.target.value as TypeFilter)}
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
          onSaved={() => {
            setEditor(null)
            roles.reload()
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
    </ManagementPage>
  )
}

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
  onSaved: () => void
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
      if (role) await updateRole(role.id, input)
      else await createRole(input)
      onSaved()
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
  const users = useApiResource(
    `role-users:${role.id}`,
    (signal) => getRoleUsers(role.id, signal),
    canReadUsers,
  )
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
      <div className={styles.detail}>
        <dl>
          <div>
            <dt>角色标识</dt>
            <dd className={styles.mono}>{role.name}</dd>
          </div>
          <div>
            <dt>业务编号</dt>
            <dd className={styles.mono}>{role.business_number}</dd>
          </div>
          <div>
            <dt>类型</dt>
            <dd>{role.builtin ? '内置角色' : '自定义角色'}</dd>
          </div>
          <div>
            <dt>状态</dt>
            <dd>
              <StatusBadge tone={role.enabled ? 'success' : 'neutral'}>
                {role.enabled ? '启用' : '已停用'}
              </StatusBadge>
            </dd>
          </div>
          <div>
            <dt>描述</dt>
            <dd>{role.description || '未设置'}</dd>
          </div>
          <div>
            <dt>权限项</dt>
            <dd>{role.permission_count} 项</dd>
          </div>
        </dl>
        <section>
          <h3>权限授权</h3>
          <div className={styles.permissionTags}>
            {role.permissions.length === 0
              ? '未授权'
              : role.permissions.map((permission) => (
                  <code key={permission} className={styles.mono}>
                    {permission}
                  </code>
                ))}
          </div>
        </section>
        <section>
          <h3>关联用户（{role.user_count}）</h3>
          {!canReadUsers ? (
            <p className={styles.muted}>
              当前账号缺少 user:read，无法查看用户明细。
            </p>
          ) : users.status === 'loading' ? (
            <Skeleton lines={3} />
          ) : users.status === 'error' ? (
            <p className={styles.muted}>用户明细加载失败。</p>
          ) : (users.data ?? []).length === 0 ? (
            <p className={styles.muted}>尚未分配该角色。</p>
          ) : (
            <ul className={styles.memberList}>
              {(users.data ?? []).map((member: RoleMember) => (
                <li key={member.id}>
                  <span>{member.display_name || member.username}</span>
                  <span className={styles.mono}>{member.business_number}</span>
                  <StatusBadge tone={member.enabled ? 'success' : 'neutral'}>
                    {member.enabled ? '启用' : '已停用'}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Drawer>
  )
}
