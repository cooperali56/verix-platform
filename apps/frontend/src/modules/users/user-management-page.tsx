import {
  AlertCircle,
  KeyRound,
  RefreshCw,
  ShieldX,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'

import {
  Avatar,
  Button,
  Checkbox,
  ConfirmDialog,
  DataTable,
  Drawer,
  EmptyState,
  ErrorState,
  ManagementPage,
  Metric,
  MetricOverview,
  RoleBadgeList,
  SegmentedFilter,
  FormField,
  Input,
  PageSection,
  Pagination,
  RowActionMenu,
  SearchInput,
  Skeleton,
  StatusBadge,
  Surface,
  DataToolbar,
  useToast,
  type DataColumn,
  type RowAction,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError } from '@/shared/api'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  createOneTimeCredential,
  createUser,
  getUser,
  getUserLogins,
  listRoles,
  listUsers,
  resetUserPassword,
  roleName,
  setUserRoles,
  setUserStatus,
  updateUser,
  type LoginDetails,
  type RoleCatalog,
  type UserDetails,
} from './api'
import styles from './user-management-page.module.css'

type StatusFilter = 'all' | 'enabled' | 'disabled'

type DrawerState =
  | { kind: 'create' }
  | { kind: 'edit'; user: UserDetails }
  | { kind: 'roles'; user: UserDetails }
  | { kind: 'detail'; user: UserDetails }
  | {
      kind: 'credential'
      username: string
      code: string
      warning?: string
    }
  | null

type ConfirmState = {
  kind: 'disable' | 'enable' | 'reset'
  user: UserDetails
} | null

const PAGE_SIZE = 20

export function UserManagementPage() {
  useDocumentTitle('用户管理 · VERIX')
  const { state } = useAuth()
  const { toast } = useToast()
  const user = state.status === 'authenticated' ? state.user : null
  const canCreate = hasPermission(user, 'user:create')
  const canUpdate = hasPermission(user, 'user:update')
  const canAssign = hasPermission(user, 'user:assign')
  const canStatus = hasPermission(user, 'user:status')
  const canReset = hasPermission(user, 'user:reset-password')
  const canReadRoles = hasPermission(user, 'role:read')

  const [searchDraft, setSearchDraft] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [drawer, setDrawer] = useState<DrawerState>(null)
  const [confirm, setConfirm] = useState<ConfirmState>(null)
  const [confirmLoading, setConfirmLoading] = useState(false)
  const searchTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(searchTimer.current), [])

  const users = useApiResource(
    `users:${search}:${statusFilter}:${page}:${pageSize}`,
    (signal) =>
      listUsers(
        {
          q: search,
          enabled:
            statusFilter === 'all' ? undefined : statusFilter === 'enabled',
          limit: pageSize,
          offset: (page - 1) * pageSize,
        },
        signal,
      ),
  )
  const roles = useApiResource('identity-roles', listRoles, canReadRoles)

  const items = users.status === 'success' ? users.data.items : []
  const total = users.status === 'success' ? users.data.total : 0
  const enabledCount = items.filter((item) => item.enabled).length
  const disabledCount = items.length - enabledCount
  const roleOptions = roles.status === 'success' ? roles.data.roles : []

  function refresh() {
    users.reload()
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

  function selectStatus(next: StatusFilter) {
    setStatusFilter(next)
    setPage(1)
  }

  const columns: DataColumn<UserDetails>[] = [
    {
      id: 'user',
      header: '用户',
      width: '30%',
      cell: (row) => (
        <div className={styles.userIdentity}>
          <Avatar name={row.display_name || row.username} />
          <div className={styles.userCell}>
            <strong>{row.display_name || row.username}</strong>
            <span>{row.username}</span>
          </div>
        </div>
      ),
    },
    {
      id: 'number',
      header: '编号',
      cell: (row) => <code className={styles.mono}>{row.business_number}</code>,
      width: '110px',
    },
    {
      id: 'roles',
      header: '角色',
      width: '26%',
      cell: (row) =>
        roles.status === 'loading' ? (
          <Skeleton width={96} height={14} />
        ) : (
          <RoleBadgeList
            roles={row.roles.map((id) => ({
              id,
              name: canReadRoles ? roleName(id, roles.data?.roles ?? []) : '—',
            }))}
          />
        ),
    },
    {
      id: 'status',
      header: '状态',
      cell: (row) => (
        <StatusBadge tone={row.enabled ? 'success' : 'neutral'}>
          {row.enabled ? '启用' : '已停用'}
        </StatusBadge>
      ),
      width: '84px',
    },
    {
      id: 'created',
      header: '创建时间',
      cell: (row) => (
        <span className={styles.muted}>{formatDate(row.created_at)}</span>
      ),
      width: '132px',
    },
    {
      id: 'actions',
      header: '操作',
      align: 'right',
      width: '48px',
      cell: (row) => (
        <RowActionMenu
          label={`${row.username} 操作`}
          actions={userActions(row)}
        />
      ),
    },
  ]

  function userActions(row: UserDetails): RowAction[] {
    const isSelf = row.id === user?.id
    const actions: RowAction[] = [
      {
        id: 'detail',
        label: '查看详情',
        onSelect: () => setDrawer({ kind: 'detail', user: row }),
      },
    ]
    if (canUpdate) {
      actions.push({
        id: 'edit',
        label: '编辑用户',
        onSelect: () => setDrawer({ kind: 'edit', user: row }),
      })
    }
    if (canAssign) {
      actions.push({
        id: 'roles',
        label: isSelf ? '当前账号角色不可调整' : '分配角色',
        disabled: isSelf,
        onSelect: () => setDrawer({ kind: 'roles', user: row }),
      })
    }
    if (canReset) {
      actions.push({
        id: 'reset',
        label: '重置密码',
        onSelect: () => setConfirm({ kind: 'reset', user: row }),
      })
    }
    if (canStatus) {
      actions.push({
        id: 'status',
        label: isSelf
          ? '当前账号不可停用'
          : row.enabled
            ? '停用账号'
            : '启用账号',
        disabled: isSelf,
        tone: row.enabled ? 'danger' : 'default',
        onSelect: () =>
          setConfirm({
            kind: row.enabled ? 'disable' : 'enable',
            user: row,
          }),
      })
    }
    return actions
  }

  async function handleConfirm() {
    if (!confirm || confirmLoading) return
    setConfirmLoading(true)
    try {
      if (confirm.kind === 'reset') {
        const credential = await createOneTimeCredential()
        await resetUserPassword(confirm.user.id, credential.digest)
        setConfirm(null)
        setDrawer({
          kind: 'credential',
          username: confirm.user.username,
          code: credential.code,
        })
        toast({
          tone: 'success',
          title: '已签发一次性设置凭据',
          description: '请通过安全渠道交付，凭据只显示一次。',
        })
      } else {
        await setUserStatus(confirm.user.id, confirm.kind === 'enable')
        setConfirm(null)
        users.reload()
        toast({
          tone: 'success',
          title: confirm.kind === 'enable' ? '账号已启用' : '账号已停用',
          description: confirm.user.username,
        })
      }
    } catch (error) {
      const message =
        isApiError(error) && error.status === 409
          ? '操作被拒绝：该账号是最后一名超级管理员，不能停用。'
          : isApiError(error)
            ? error.message
            : '操作失败，请稍后重试。'
      toast({ tone: 'danger', title: '操作失败', description: message })
    } finally {
      setConfirmLoading(false)
    }
  }

  return (
    <ManagementPage
      title="用户账号"
      description="管理账号资料、角色与访问状态。"
      actions={
        canCreate ? (
          <Button
            leadingIcon={UserPlus}
            onClick={() => setDrawer({ kind: 'create' })}
          >
            新建用户
          </Button>
        ) : null
      }
      metrics={
        <MetricOverview>
          <Surface variant="feature" className={styles.featureMetric}>
            <Metric
              tone="feature"
              label="筛选结果"
              value={total}
              hint="当前搜索与筛选总量"
              icon={Users}
              loading={users.status === 'loading'}
            />
          </Surface>
          <Surface variant="standard" className={styles.metricModule}>
            <Metric
              label="本页启用"
              value={enabledCount}
              hint="当前页账号"
              icon={UserCheck}
              iconTone="info"
              loading={users.status === 'loading'}
            />
          </Surface>
          <Surface variant="standard" className={styles.metricModule}>
            <Metric
              label="本页停用"
              value={disabledCount}
              hint="当前页账号"
              icon={UserX}
              tone="default"
              loading={users.status === 'loading'}
            />
          </Surface>
        </MetricOverview>
      }
    >
      <Surface className={styles.listSurface}>
        <PageSection title="账号列表" description="查找账号并管理状态与角色。">
          <DataToolbar
            actions={
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={RefreshCw}
                onClick={refresh}
                loading={users.status === 'loading' && users.data !== undefined}
              >
                刷新
              </Button>
            }
          >
            <SearchInput
              label="搜索用户"
              value={searchDraft}
              onChange={scheduleSearch}
              onSubmit={() => applySearch()}
              placeholder="用户名、显示名称或编号"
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
          </DataToolbar>

          {users.status === 'error' ? (
            isApiError(users.error) && users.error.status === 403 ? (
              <EmptyState
                size="compact"
                icon={ShieldX}
                title="无权限查看用户"
                description="当前账号缺少 user:read 权限。"
              />
            ) : (
              <ErrorState
                title="用户列表加载失败"
                description={users.error.message}
                requestId={
                  isApiError(users.error) ? users.error.requestId : undefined
                }
                onRetry={users.reload}
              />
            )
          ) : (
            <>
              <DataTable
                columns={columns}
                rows={items}
                rowKey={(row) => row.id}
                caption="用户列表"
                loading={users.status === 'loading'}
                emptyTitle="没有匹配的用户"
                emptyDescription="调整搜索或筛选条件后重试。"
              />
              <Pagination
                page={page}
                pageSize={pageSize}
                total={total}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  setPage(1)
                }}
              />
            </>
          )}
        </PageSection>
      </Surface>

      {drawer?.kind === 'create' ? (
        <UserFormDrawer
          key="create"
          mode="create"
          roles={roleOptions}
          canAssign={canAssign}
          onClose={() => setDrawer(null)}
          onCredential={(username, code, warning) =>
            setDrawer({ kind: 'credential', username, code, warning })
          }
          onSaved={refresh}
        />
      ) : null}

      {drawer?.kind === 'edit' ? (
        <UserFormDrawer
          key={`edit-${drawer.user.id}`}
          mode="edit"
          user={drawer.user}
          roles={roleOptions}
          canAssign={canAssign}
          onClose={() => setDrawer(null)}
          onCredential={(username, code, warning) =>
            setDrawer({ kind: 'credential', username, code, warning })
          }
          onSaved={refresh}
        />
      ) : null}

      {drawer?.kind === 'roles' ? (
        <RoleAssignmentDrawer
          key={`roles-${drawer.user.id}`}
          user={drawer.user}
          roles={roleOptions}
          onClose={() => setDrawer(null)}
          onSaved={() => {
            setDrawer(null)
            refresh()
          }}
        />
      ) : null}

      {drawer?.kind === 'detail' ? (
        <UserDetailDrawer
          key={`detail-${drawer.user.id}`}
          userId={drawer.user.id}
          roles={roleOptions}
          onClose={() => setDrawer(null)}
        />
      ) : null}

      {drawer?.kind === 'credential' ? (
        <CredentialDrawer
          username={drawer.username}
          code={drawer.code}
          warning={drawer.warning}
          onClose={() => setDrawer(null)}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={
          confirm?.kind === 'reset'
            ? '重置密码'
            : confirm?.kind === 'enable'
              ? '启用账号'
              : '停用账号'
        }
        description={
          confirm?.kind === 'reset'
            ? `将为 ${confirm?.user.username ?? ''} 签发一次性设置凭据，旧密码和现有会话会失效。`
            : confirm?.kind === 'enable'
              ? `确认启用 ${confirm?.user.username ?? ''}？`
              : `确认停用 ${confirm?.user.username ?? ''}？停用后现有会话会失效；最后一名超级管理员不能被停用。`
        }
        confirmLabel={
          confirm?.kind === 'reset'
            ? '签发凭据'
            : confirm?.kind === 'enable'
              ? '启用'
              : '停用'
        }
        tone={confirm?.kind === 'enable' ? 'default' : 'danger'}
        loading={confirmLoading}
        onConfirm={() => void handleConfirm()}
        onClose={() => {
          if (!confirmLoading) setConfirm(null)
        }}
      />
    </ManagementPage>
  )
}

function UserFormDrawer({
  mode,
  user,
  roles,
  canAssign,
  onClose,
  onCredential,
  onSaved,
}: {
  mode: 'create' | 'edit'
  user?: UserDetails
  roles: RoleCatalog['roles']
  canAssign: boolean
  onClose: () => void
  onCredential: (username: string, code: string, warning?: string) => void
  onSaved: () => void
}) {
  const [username, setUsername] = useState(user?.username ?? '')
  const [displayName, setDisplayName] = useState(user?.display_name ?? '')
  const [selectedRoles, setSelectedRoles] = useState<string[]>(
    user?.roles ?? [],
  )
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [usernameError, setUsernameError] = useState<string | undefined>()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    if (!username.trim()) {
      setUsernameError('请输入账号。')
      return
    }
    setUsernameError(undefined)
    setError(null)
    setSubmitting(true)
    try {
      if (mode === 'create') {
        const credential = await createOneTimeCredential()
        const created = await createUser({
          username: username.trim(),
          display_name: displayName.trim() || null,
          digest: credential.digest,
        })
        let warning: string | undefined
        if (canAssign && selectedRoles.length > 0) {
          try {
            await setUserRoles(created.id, selectedRoles)
          } catch {
            warning = '用户已创建，但角色分配失败；请在用户详情中重新分配。'
          }
        }
        onSaved()
        onCredential(created.username, credential.code, warning)
      } else if (user) {
        await updateUser(user.id, {
          username: username.trim(),
          display_name: displayName.trim() || null,
        })
        if (canAssign) {
          await setUserRoles(user.id, selectedRoles)
        }
        onSaved()
        onClose()
      }
    } catch (caught) {
      setError(
        isApiError(caught)
          ? caught.status === 409
            ? '账号已存在，请更换用户名。'
            : caught.message
          : '保存失败，请稍后重试。',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Drawer
      open
      onClose={onClose}
      title={mode === 'create' ? '新建用户' : '编辑用户'}
      description={
        mode === 'create'
          ? '创建后将生成一次性设置凭据，用于用户首次设置密码。'
          : '修改账号资料与角色。'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            取消
          </Button>
          <Button type="submit" form="user-form" loading={submitting}>
            {mode === 'create' ? '创建并生成凭据' : '保存'}
          </Button>
        </>
      }
    >
      <form
        id="user-form"
        className={styles.form}
        onSubmit={handleSubmit}
        noValidate
      >
        {error ? <ErrorState title="保存失败" description={error} /> : null}
        <FormField
          id="user-username"
          label="账号"
          error={usernameError}
          hint="账号用于登录，创建后可修改。"
          required
        >
          <Input
            value={username}
            maxLength={128}
            autoComplete="off"
            onChange={(event) => setUsername(event.target.value)}
            disabled={submitting}
          />
        </FormField>
        <FormField id="user-display-name" label="显示名称">
          <Input
            value={displayName}
            maxLength={100}
            onChange={(event) => setDisplayName(event.target.value)}
            disabled={submitting}
          />
        </FormField>
        {canAssign ? (
          <fieldset className={styles.rolesFieldset} disabled={submitting}>
            <legend>角色</legend>
            {roles.length === 0 ? (
              <p className={styles.muted}>角色数据不可用或尚未配置。</p>
            ) : (
              <div className={styles.roleOptions}>
                {roles.map((role) => (
                  <Checkbox
                    key={role.id}
                    label={
                      <span>
                        {role.name}
                        {role.builtin ? ' · 内置' : ''}
                      </span>
                    }
                    checked={selectedRoles.includes(role.id)}
                    onChange={(event) =>
                      setSelectedRoles((current) =>
                        event.target.checked
                          ? [...current, role.id]
                          : current.filter((id) => id !== role.id),
                      )
                    }
                  />
                ))}
              </div>
            )}
          </fieldset>
        ) : null}
      </form>
    </Drawer>
  )
}

function RoleAssignmentDrawer({
  user,
  roles,
  onClose,
  onSaved,
}: {
  user: UserDetails
  roles: RoleCatalog['roles']
  onClose: () => void
  onSaved: () => void
}) {
  const [selected, setSelected] = useState<string[]>(user.roles)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await setUserRoles(user.id, selected)
      onSaved()
    } catch (caught) {
      setError(
        isApiError(caught)
          ? caught.status === 409
            ? '该变更会使超级管理员角色失去可用账号，已拒绝。'
            : caught.message
          : '角色分配失败。',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Drawer
      open
      onClose={onClose}
      title="分配角色"
      description={`调整 ${user.username} 的角色。`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            取消
          </Button>
          <Button type="submit" form="role-form" loading={submitting}>
            保存角色
          </Button>
        </>
      }
    >
      <form id="role-form" className={styles.form} onSubmit={handleSubmit}>
        {error ? <ErrorState title="角色分配失败" description={error} /> : null}
        {roles.length === 0 ? (
          <EmptyState
            size="compact"
            icon={ShieldX}
            title="角色数据不可用"
            description="当前账号不能读取角色目录。"
          />
        ) : (
          <div className={styles.roleOptions}>
            {roles.map((role) => (
              <Checkbox
                key={role.id}
                label={`${role.name}${role.builtin ? ' · 内置' : ''}`}
                description={role.permissions.join(' · ')}
                checked={selected.includes(role.id)}
                onChange={(event) =>
                  setSelected((current) =>
                    event.target.checked
                      ? [...current, role.id]
                      : current.filter((id) => id !== role.id),
                  )
                }
              />
            ))}
          </div>
        )}
      </form>
    </Drawer>
  )
}

function UserDetailDrawer({
  userId,
  roles,
  onClose,
}: {
  userId: string
  roles: RoleCatalog['roles']
  onClose: () => void
}) {
  const detail = useApiResource(`user-detail:${userId}`, (signal) =>
    getUser(userId, signal),
  )
  const logins = useApiResource(`user-logins:${userId}`, (signal) =>
    getUserLogins(userId, signal),
  )

  return (
    <Drawer open onClose={onClose} title="用户详情" size="md">
      {detail.status === 'loading' ? (
        <Skeleton lines={5} />
      ) : detail.status === 'error' ? (
        <ErrorState
          title="用户详情加载失败"
          description={detail.error.message}
          onRetry={detail.reload}
        />
      ) : detail.status === 'success' ? (
        <div className={styles.detail}>
          <dl>
            <div>
              <dt>账号</dt>
              <dd>{detail.data.username}</dd>
            </div>
            <div>
              <dt>显示名称</dt>
              <dd>{detail.data.display_name || '未设置'}</dd>
            </div>
            <div>
              <dt>业务编号</dt>
              <dd className={styles.mono}>{detail.data.business_number}</dd>
            </div>
            <div>
              <dt>状态</dt>
              <dd>
                <StatusBadge tone={detail.data.enabled ? 'success' : 'neutral'}>
                  {detail.data.enabled ? '启用' : '已停用'}
                </StatusBadge>
              </dd>
            </div>
            <div>
              <dt>角色</dt>
              <dd>
                {detail.data.roles.length === 0
                  ? '未分配'
                  : detail.data.roles
                      .map((id) => roleName(id, roles))
                      .join('、')}
              </dd>
            </div>
            <div>
              <dt>创建时间</dt>
              <dd>{formatDate(detail.data.created_at)}</dd>
            </div>
          </dl>

          <section className={styles.loginSection}>
            <h3>最近登录</h3>
            {logins.status === 'loading' ? (
              <Skeleton lines={2} />
            ) : logins.status === 'error' ? (
              <p className={styles.muted}>登录记录暂不可用。</p>
            ) : logins.status === 'success' && logins.data.length === 0 ? (
              <p className={styles.muted}>暂无登录记录。</p>
            ) : logins.status === 'success' ? (
              <ul className={styles.loginList}>
                {logins.data.slice(0, 5).map((record: LoginDetails, index) => (
                  <li key={`${record.occurred_at}-${index}`}>
                    <span>{record.success ? '成功' : '失败'}</span>
                    <span>{formatDate(record.occurred_at)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </div>
      ) : null}
    </Drawer>
  )
}

function CredentialDrawer({
  username,
  code,
  warning,
  onClose,
}: {
  username: string
  code: string
  warning?: string
  onClose: () => void
}) {
  const { toast } = useToast()
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)
  const link = `${window.location.origin}/recover?username=${encodeURIComponent(username)}`

  async function copy(value: string, kind: 'code' | 'link') {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(kind)
      toast({ tone: 'success', title: '已复制' })
    } catch {
      toast({
        tone: 'danger',
        title: '复制失败',
        description: '请手动选择文本复制。',
      })
    }
  }

  return (
    <Drawer
      open
      onClose={onClose}
      title="一次性设置凭据"
      description="凭据仅显示一次；关闭后无法再次查看。"
      size="md"
    >
      <div className={styles.credential}>
        {warning ? <ErrorState title="部分完成" description={warning} /> : null}
        <p className={styles.muted}>
          将以下账号、凭据和激活链接通过安全渠道交给用户。用户打开链接后设置密码。
        </p>
        <div className={styles.credentialRow}>
          <span>账号</span>
          <code>{username}</code>
        </div>
        <div className={styles.credentialRow}>
          <span>一次性凭据</span>
          <code className={styles.code}>{code}</code>
        </div>
        <div className={styles.credentialActions}>
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={KeyRound}
            onClick={() => void copy(code, 'code')}
          >
            {copied === 'code' ? '已复制凭据' : '复制凭据'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void copy(link, 'link')}
          >
            {copied === 'link' ? '已复制链接' : '复制激活链接'}
          </Button>
        </div>
        <div className={styles.linkBox}>
          <span>激活链接</span>
          <a href={link} target="_blank" rel="noreferrer">
            {link}
          </a>
        </div>
        <p className={styles.warning}>
          <AlertCircle size={14} aria-hidden="true" />
          凭据有效期 30 分钟。不要通过邮件、聊天群或日志长期保存。
        </p>
      </div>
    </Drawer>
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
