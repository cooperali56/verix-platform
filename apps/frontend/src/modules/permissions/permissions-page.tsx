import { Layers, RefreshCw, ShieldX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import {
  Button,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  ManagementPage,
  MetricCard,
  MetricOverview,
  PageSection,
  Pagination,
  SearchInput,
  SegmentedFilter,
  Skeleton,
  StatusBadge,
  Surface,
  type DataColumn,
} from '@/design-system'
import { isApiError } from '@/shared/api'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import { getPermission, listPermissions, type PermissionDetails } from './api'
import styles from './permissions-page.module.css'

const PAGE_SIZE = 20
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

export function PermissionsPage() {
  useDocumentTitle('权限管理 · VERIX')
  const [searchDraft, setSearchDraft] = useState('')
  const [search, setSearch] = useState('')
  const [module, setModule] = useState('all')
  const [protectedFilter, setProtectedFilter] = useState<ProtectedFilter>('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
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
          onClick={() => setDetail(permission)}
        >
          详情
        </button>
      ),
    },
  ]

  return (
    <ManagementPage
      title="权限管理"
      description="查看系统注册的权限点、所属模块与角色授权关系。"
      metrics={
        <MetricOverview>
          <MetricCard
            variant="primary"
            label="权限点总数"
            value={all.length || '—'}
            hint="系统注册的权限资源"
            loading={permissions.status === 'loading'}
          />
          <MetricCard
            variant="information"
            label="业务模块"
            value={modules.length || '—'}
            hint="按功能域分组"
            icon={Layers}
            loading={permissions.status === 'loading'}
          />
          <MetricCard
            variant="warning"
            label="受保护权限"
            value={
              all.filter((permission) => permission.protected).length || '—'
            }
            hint="需重点审计的授权"
            icon={ShieldX}
            loading={permissions.status === 'loading'}
          />
        </MetricOverview>
      }
    >
      <Surface className={styles.listSurface}>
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
            <div className={styles.catalog}>
              <Surface
                variant="subtle"
                className={styles.modulesSurface}
                role="navigation"
                aria-label="权限模块"
              >
                <div className={styles.modules}>
                  <button
                    type="button"
                    className={[
                      styles.moduleButton,
                      module === 'all' ? styles.moduleActive : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => selectModule('all')}
                  >
                    <span className={styles.moduleName}>
                      <span className={styles.moduleDot} data-tone="action" />
                      全部权限
                    </span>
                    <span className={styles.moduleCount}>{all.length}</span>
                  </button>
                  {modules.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={[
                        styles.moduleButton,
                        module === item ? styles.moduleActive : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => selectModule(item)}
                    >
                      <span className={styles.moduleName}>
                        <span
                          className={styles.moduleDot}
                          data-tone={moduleTone(item)}
                        />
                        {item}
                      </span>
                      <span className={styles.moduleCount}>
                        {
                          all.filter((permission) => permission.module === item)
                            .length
                        }
                      </span>
                    </button>
                  ))}
                </div>
              </Surface>
              <div className={styles.catalogMain}>
                <DataToolbar>
                  <SearchInput
                    label="搜索权限"
                    value={searchDraft}
                    onChange={scheduleSearch}
                    onSubmit={() => applySearch()}
                    placeholder="权限名称或标识"
                  />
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
                    onClick={permissions.reload}
                  >
                    刷新
                  </Button>
                </DataToolbar>
                <DataTable
                  columns={columns}
                  rows={rows}
                  rowKey={(permission) => permission.code}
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
              </div>
            </div>
          )}
        </PageSection>
      </Surface>

      {detail ? (
        <PermissionDetailDrawer
          permission={detail}
          onClose={() => setDetail(null)}
        />
      ) : null}
    </ManagementPage>
  )
}

function PermissionDetailDrawer({
  permission,
  onClose,
}: {
  permission: PermissionDetails
  onClose: () => void
}) {
  const detail = useApiResource(`permission:${permission.code}`, (signal) =>
    getPermission(permission.code, signal),
  )
  return (
    <Drawer
      open
      onClose={onClose}
      title="权限详情"
      description={permission.module}
    >
      <div className={styles.detail}>
        <div className={styles.permissionHeading}>
          <div>
            <h3>{permission.name}</h3>
            <code className={styles.mono}>{permission.code}</code>
          </div>
          <StatusBadge tone={permission.protected ? 'warning' : 'neutral'}>
            {permission.protected ? '受保护' : '标准'}
          </StatusBadge>
        </div>
        <p className={styles.description}>{permission.description}</p>
        <section>
          <h3>
            关联角色（
            {detail.data?.permission.role_count ?? permission.role_count}）
          </h3>
          {detail.status === 'loading' ? (
            <Skeleton lines={3} />
          ) : detail.status === 'error' ? (
            <p className={styles.muted}>关联角色加载失败。</p>
          ) : detail.data?.roles.length === 0 ? (
            <p className={styles.muted}>尚未有角色获得该权限。</p>
          ) : (
            <ul className={styles.roleList}>
              {detail.data?.roles.map((role) => (
                <li key={role.id}>
                  <span>{role.display_name || role.name}</span>
                  <code className={styles.mono}>{role.name}</code>
                  <StatusBadge tone={role.enabled ? 'success' : 'neutral'}>
                    {role.enabled ? '启用' : '已停用'}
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
