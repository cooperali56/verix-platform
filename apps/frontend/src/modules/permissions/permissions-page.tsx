import {
  AlertTriangle,
  ArrowUpRight,
  KeyRound,
  RefreshCw,
  Shield,
  ShieldX,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  Button,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  PageSection,
  Pagination,
  SearchInput,
  SegmentedFilter,
  Skeleton,
  StatusBadge,
  Surface,
  type DataColumn,
} from '@/design-system'
import { useAuth } from '@/modules/auth'
import { isApiError } from '@/shared/api'
import { readSessionState, writeSessionState } from '@/shared/lib/session-state'
import { useApiResource } from '@/shared/hooks/use-api-resource'

import { getPermission, listPermissions, type PermissionDetails } from './api'
import inspectorStyles from '@/modules/access/access-inspector.module.css'

import styles from './permissions-page.module.css'

const PAGE_SIZE = 20
const PERMISSIONS_STATE_KEY = 'verix-access-permissions-state'
const DEFAULT_PERMISSIONS_STATE = {
  search: '',
  module: 'all',
  protectedFilter: 'all' as ProtectedFilter,
  page: 1,
  pageSize: PAGE_SIZE,
}
type ProtectedFilter = 'all' | 'protected' | 'standard'
type ModuleTone = 'info' | 'success' | 'warning' | 'intelligence' | 'neutral'
const MODULE_TONES: Record<string, ModuleTone> = {
  用户与权限: 'intelligence',
  系统设置: 'info',
  审计: 'warning',
  任务: 'success',
  项目: 'intelligence',
}
function moduleTone(module: string): ModuleTone {
  return MODULE_TONES[module] ?? 'neutral'
}

export type PermissionsPageProps = {
  onSelectPermission?: (permission: PermissionDetails) => void
  selectedCode?: string
  initialSearch?: string
  autoSelect?: boolean
  onDataChanged?: () => void
}

export function PermissionsPage({
  onSelectPermission,
  selectedCode,
  initialSearch = '',
  autoSelect = false,
  onDataChanged,
}: PermissionsPageProps = {}) {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const stateKey = `${PERMISSIONS_STATE_KEY}:${user?.id ?? 'anonymous'}`
  const [initialState] = useState(() =>
    readSessionState(stateKey, DEFAULT_PERMISSIONS_STATE),
  )
  const hasInitialSearch = initialSearch.length > 0
  const [searchDraft, setSearchDraft] = useState(
    hasInitialSearch ? initialSearch : initialState.search,
  )
  const [search, setSearch] = useState(
    hasInitialSearch ? initialSearch : initialState.search,
  )
  const [module, setModule] = useState(
    hasInitialSearch ? 'all' : initialState.module,
  )
  const [protectedFilter, setProtectedFilter] = useState<ProtectedFilter>(
    hasInitialSearch ? 'all' : initialState.protectedFilter,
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
      module,
      protectedFilter,
      page,
      pageSize,
    })
  }, [stateKey, search, module, protectedFilter, page, pageSize])
  const [detail, setDetail] = useState<PermissionDetails | null>(null)
  const searchTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(searchTimer.current), [])

  const permissions = useApiResource('permissions', listPermissions)
  const all = permissions.status === 'success' ? permissions.data : []
  const modules = [...new Set(all.map((permission) => permission.module))]
  const filtered = all.filter((permission) => {
    const needle = search.toLowerCase()
    const matchesSearch =
      !needle ||
      permission.name.toLowerCase().includes(needle) ||
      permission.code.toLowerCase().includes(needle) ||
      permission.description.toLowerCase().includes(needle)
    const matchesModule = module === 'all' || permission.module === module
    const matchesProtected =
      protectedFilter === 'all' ||
      (protectedFilter === 'protected'
        ? permission.protected
        : !permission.protected)
    return matchesSearch && matchesModule && matchesProtected
  })
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const rows = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  )

  useEffect(() => {
    if (!autoSelect || !onSelectPermission || selectedCode) return
    const first = rows[0]
    if (first) onSelectPermission(first)
  }, [autoSelect, onSelectPermission, rows, selectedCode])

  function applySearch(value = searchDraft) {
    setSearch(value.trim())
    setPage(1)
  }

  function scheduleSearch(value: string) {
    setSearchDraft(value)
    window.clearTimeout(searchTimer.current)
    searchTimer.current = window.setTimeout(() => applySearch(value), 350)
  }

  function selectModule(value: string) {
    setModule(value)
    setPage(1)
  }

  function selectProtected(value: ProtectedFilter) {
    setProtectedFilter(value)
    setPage(1)
  }

  const columns: DataColumn<PermissionDetails>[] = [
    {
      id: 'permission',
      header: '权限名称 / 标识',
      width: '36%',
      cell: (permission) => (
        <div className={styles.permissionIdentity}>
          <strong>{permission.name}</strong>
          <code className={styles.mono}>{permission.code}</code>
        </div>
      ),
    },
    {
      id: 'module',
      header: '所属模块',
      width: '16%',
      cell: (permission) => (
        <StatusBadge tone={moduleTone(permission.module)} withDot={false}>
          {permission.module}
        </StatusBadge>
      ),
    },
    {
      id: 'protected',
      header: '级别',
      width: '100px',
      cell: (permission) => (
        <StatusBadge tone={permission.protected ? 'warning' : 'neutral'}>
          {permission.protected ? '受保护' : '标准'}
        </StatusBadge>
      ),
    },
    {
      id: 'roles',
      header: '关联角色',
      width: '112px',
      cell: (permission) => `${permission.role_count} 个`,
    },
    {
      id: 'actions',
      header: '操作',
      width: '80px',
      cell: (permission) => (
        <button
          type="button"
          className={styles.detailButton}
          onClick={() =>
            onSelectPermission
              ? onSelectPermission(permission)
              : setDetail(permission)
          }
        >
          详情
        </button>
      ),
    },
  ]

  return (
    <>
      <Surface variant="open" className={styles.listSurface}>
        <PageSection title="权限目录">
          {permissions.status === 'error' ? (
            isApiError(permissions.error) &&
            permissions.error.status === 403 ? (
              <EmptyState
                size="compact"
                icon={ShieldX}
                title="无权限查看权限目录"
                description="当前账号缺少 permission:read 权限。"
              />
            ) : (
              <ErrorState
                title="权限目录加载失败"
                description={permissions.error.message}
                onRetry={permissions.reload}
              />
            )
          ) : (
            <>
              <DataToolbar>
                <SearchInput
                  label="搜索权限"
                  value={searchDraft}
                  onChange={scheduleSearch}
                  onSubmit={() => applySearch()}
                  placeholder="权限名称或标识"
                />
                <select
                  className={styles.select}
                  aria-label="所属模块"
                  value={module}
                  onChange={(event) => selectModule(event.target.value)}
                >
                  <option value="all">全部模块（{all.length}）</option>
                  {modules.map((item) => (
                    <option key={item} value={item}>
                      {item}（
                      {
                        all.filter((permission) => permission.module === item)
                          .length
                      }
                      ）
                    </option>
                  ))}
                </select>
                <SegmentedFilter
                  label="权限级别"
                  value={protectedFilter}
                  onChange={selectProtected}
                  options={[
                    { value: 'all', label: '全部' },
                    { value: 'protected', label: '受保护' },
                    { value: 'standard', label: '标准' },
                  ]}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={RefreshCw}
                  onClick={() => {
                    permissions.reload()
                    onDataChanged?.()
                  }}
                >
                  刷新
                </Button>
              </DataToolbar>
              <DataTable
                columns={columns}
                rows={rows}
                rowKey={(permission) => permission.code}
                selectedKey={selectedCode}
                onRowSelect={onSelectPermission}
                caption="权限目录"
                emptyTitle="没有匹配的权限"
                emptyDescription="调整搜索、模块或级别筛选。"
              />
              <Pagination
                page={currentPage}
                pageSize={pageSize}
                total={filtered.length}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next)
                  setPage(1)
                }}
              />
            </>
          )}
        </PageSection>
      </Surface>

      {detail ? (
        <PermissionDetailDrawer
          permission={detail}
          onClose={() => setDetail(null)}
        />
      ) : null}
    </>
  )
}

export function PermissionDetailPanel({
  permission,
}: {
  permission: PermissionDetails
}) {
  const detail = useApiResource(`permission:${permission.code}`, (signal) =>
    getPermission(permission.code, signal),
  )
  return (
    <>
      <div className={inspectorStyles.identity}>
        <span
          className={inspectorStyles.avatar}
          data-tone="warning"
          aria-hidden="true"
        >
          <KeyRound size={24} aria-hidden="true" />
        </span>
        <div className={inspectorStyles.identityCopy}>
          <h2 className={inspectorStyles.title}>{permission.name}</h2>
          <span className={inspectorStyles.code}>{permission.code}</span>
        </div>
      </div>

      <div className={inspectorStyles.lines}>
        <div className={inspectorStyles.line}>
          <span className={inspectorStyles.lineLabel}>模块</span>
          <span className={inspectorStyles.lineValue}>
            <StatusBadge tone={moduleTone(permission.module)} withDot={false}>
              {permission.module}
            </StatusBadge>
          </span>
        </div>
        <div className={inspectorStyles.line}>
          <span className={inspectorStyles.lineLabel}>级别</span>
          <span className={inspectorStyles.lineValue}>
            <StatusBadge tone={permission.protected ? 'warning' : 'neutral'}>
              {permission.protected ? '受保护' : '标准'}
            </StatusBadge>
          </span>
        </div>
      </div>

      {permission.description ? (
        <p className={inspectorStyles.description}>{permission.description}</p>
      ) : null}

      <section className={inspectorStyles.section}>
        <div className={inspectorStyles.sectionHead}>
          <h3 className={inspectorStyles.sectionTitle}>关联角色</h3>
          <StatusBadge tone="intelligence">
            {detail.data?.permission.role_count ?? permission.role_count} 个
          </StatusBadge>
        </div>
        {detail.status === 'loading' ? (
          <Skeleton lines={3} />
        ) : detail.status === 'error' ? (
          <p className={inspectorStyles.emptyRelation}>关联角色加载失败。</p>
        ) : detail.data?.roles.length === 0 ? (
          <p className={inspectorStyles.emptyRelation}>
            尚未有角色获得该权限。
          </p>
        ) : (
          <div className={inspectorStyles.relations}>
            {detail.data?.roles.map((role) => (
              <Link
                key={role.id}
                className={inspectorStyles.relation}
                to={`/app/settings/roles?q=${encodeURIComponent(role.display_name || role.name)}&focus=1`}
              >
                <span className={inspectorStyles.relationMain}>
                  <span
                    className={inspectorStyles.relationIcon}
                    data-tone="intelligence"
                  >
                    <Shield size={14} aria-hidden="true" />
                  </span>
                  <span className={inspectorStyles.relationCopy}>
                    <span className={inspectorStyles.relationLabel}>
                      {role.display_name || role.name}
                    </span>
                    <span className={inspectorStyles.relationMeta}>
                      {role.name}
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

      {permission.protected ? (
        <p className={inspectorStyles.warning}>
          <AlertTriangle size={15} aria-hidden="true" />
          受保护权限，授权需审慎确认。
        </p>
      ) : null}
    </>
  )
}
function PermissionDetailDrawer({
  permission,
  onClose,
}: {
  permission: PermissionDetails
  onClose: () => void
}) {
  return (
    <Drawer
      open
      onClose={onClose}
      title="权限详情"
      description={permission.module}
    >
      <PermissionDetailPanel permission={permission} />
    </Drawer>
  )
}
