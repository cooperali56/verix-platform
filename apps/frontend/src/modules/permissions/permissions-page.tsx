import { useCallback, useEffect, useMemo, useState } from 'react'
import { Lock, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import {
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  Icon,
  Skeleton,
  StatusBadge,
} from '@/design-system'
import {
  permissionModuleLabel,
  toneForPermissionModule,
  type MineralTone,
} from '@/modules/access/access-tones'
import { AccessWorkspace } from '@/modules/access/access-workspace'
import styles from '@/modules/access/access-workspace.module.css'
import { isApiError, userMessage } from '@/shared/api/errors'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  getPermission,
  listPermissions,
  type PermissionDetails,
  type PermissionRoleListing,
} from './api'

const DOT_CLASS: Record<MineralTone, string> = {
  vermilion: styles.dotVermilion ?? '',
  cobalt: styles.dotCobalt ?? '',
  viridian: styles.dotViridian ?? '',
  marigold: styles.dotMarigold ?? '',
  berry: styles.dotBerry ?? '',
}

export function PermissionsPage() {
  useDocumentTitle('权限目录 · VERIX')
  const navigate = useNavigate()

  const [permissions, setPermissions] = useState<PermissionDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<{
    message: string
    requestId?: string
  } | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  const [queryText, setQueryText] = useState('')
  const [selectedModule, setSelectedModule] = useState<string>('all')
  const [protectedOnly, setProtectedOnly] = useState(false)

  const [selectedCode, setSelectedCode] = useState<string | null>(null)
  const [listing, setListing] = useState<PermissionRoleListing | null>(null)
  const [listingLoading, setListingLoading] = useState(false)

  const refresh = useCallback(() => {
    setReloadTick((tick) => tick + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    listPermissions(controller.signal)
      .then((list) => {
        setPermissions(list)
        setLoadError(null)
        setLoading(false)
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return
        setLoadError({
          message: userMessage(caught, '无法加载权限目录。'),
          requestId: isApiError(caught) ? caught.requestId : undefined,
        })
        setLoading(false)
      })
    return () => controller.abort()
  }, [reloadTick])

  useEffect(() => {
    if (!selectedCode) return
    const controller = new AbortController()
    getPermission(selectedCode, controller.signal)
      .then((data) => {
        setListing(data)
        setListingLoading(false)
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setListing(null)
        setListingLoading(false)
      })
    return () => controller.abort()
  }, [selectedCode])

  const moduleEntries = useMemo(() => {
    const map = new Map<
      string,
      { label: string; count: number; tone: MineralTone }
    >()
    for (const perm of permissions) {
      const label = permissionModuleLabel(perm.module)
      const existing = map.get(label)
      if (existing) {
        existing.count += 1
      } else {
        map.set(label, {
          label,
          count: 1,
          tone: toneForPermissionModule(perm.module),
        })
      }
    }
    return Array.from(map.values())
  }, [permissions])

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase()
    return permissions.filter((perm) => {
      const label = permissionModuleLabel(perm.module)
      if (selectedModule !== 'all' && label !== selectedModule) return false
      if (protectedOnly && !perm.protected) return false
      if (!q) return true
      return (
        perm.code.toLowerCase().includes(q) ||
        perm.name.toLowerCase().includes(q) ||
        label.toLowerCase().includes(q)
      )
    })
  }, [permissions, protectedOnly, queryText, selectedModule])

  const stats = useMemo(() => {
    const total = permissions.length
    const protectedCount = permissions.filter((item) => item.protected).length
    const aiCount = permissions.filter(
      (item) =>
        item.code.startsWith('ai:') ||
        permissionModuleLabel(item.module) === 'AI 测试引擎',
    ).length
    return {
      total,
      protectedCount,
      aiCount,
      modules: moduleEntries.length,
    }
  }, [moduleEntries.length, permissions])

  const activePermission = useMemo(
    () =>
      selectedCode
        ? (permissions.find((item) => item.code === selectedCode) ??
          listing?.permission ??
          null)
        : null,
    [listing?.permission, permissions, selectedCode],
  )

  function openPermission(code: string) {
    setSelectedCode(code)
    setListing(null)
    setListingLoading(true)
  }

  function closePermission() {
    setSelectedCode(null)
    setListing(null)
  }

  return (
    <AccessWorkspace activeTab="permissions">
      <section className={styles.metricStrip} aria-label="权限概览">
        <div className={`${styles.metricCard} ${styles.metricCardInk}`}>
          <div className={styles.metricTop}>
            <span className={styles.metricLabel}>
              <span className={`${styles.swatchDot} ${styles.dotInkSuccess}`} />
              权限总数
            </span>
            <span className={`${styles.metricPill} ${styles.pillInk}`}>
              RBAC
            </span>
          </div>
          <div className={styles.metricValueRow}>
            <span className={styles.metricValue}>{stats.total}</span>
          </div>
          <div className={styles.metricTrack}>
            <div
              className={`${styles.metricFill} ${styles.dotInkSuccess}`}
              style={{ width: stats.total > 0 ? '100%' : '0%' }}
            />
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricTop}>
            <span className={styles.metricLabel}>
              <span className={`${styles.swatchDot} ${styles.dotMarigold}`} />
              受保护权限
            </span>
          </div>
          <div className={styles.metricValueRow}>
            <span className={styles.metricValue}>{stats.protectedCount}</span>
            <span className={`${styles.metricPill} ${styles.toneMarigold}`}>
              不可剥离
            </span>
          </div>
          <div className={styles.metricTrack}>
            <div
              className={`${styles.metricFill} ${styles.dotMarigold}`}
              style={{
                width: `${stats.total ? Math.round((stats.protectedCount / stats.total) * 100) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricTop}>
            <span className={styles.metricLabel}>
              <span className={`${styles.swatchDot} ${styles.dotBerry}`} />
              AI 测试域
            </span>
          </div>
          <div className={styles.metricValueRow}>
            <span className={styles.metricValue}>{stats.aiCount}</span>
            <span className={`${styles.metricPill} ${styles.toneBerry}`}>
              智能引擎
            </span>
          </div>
          <div className={styles.metricTrack}>
            <div
              className={`${styles.metricFill} ${styles.dotBerry}`}
              style={{
                width: `${stats.total ? Math.round((stats.aiCount / stats.total) * 100) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className={styles.metricCard}>
          <div className={styles.metricTop}>
            <span className={styles.metricLabel}>
              <span className={`${styles.swatchDot} ${styles.dotCobalt}`} />
              权限模块
            </span>
          </div>
          <div className={styles.metricValueRow}>
            <span className={styles.metricValue}>{stats.modules}</span>
            <span className={`${styles.metricPill} ${styles.toneCobalt}`}>
              按域隔离
            </span>
          </div>
          <div className={styles.metricTrack}>
            <div
              className={`${styles.metricFill} ${styles.dotCobalt}`}
              style={{ width: stats.modules > 0 ? '100%' : '0%' }}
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
                placeholder="搜索权限码或名称，如 ai:run"
                aria-label="搜索权限"
                value={queryText}
                onChange={(event) => setQueryText(event.target.value)}
              />
            </div>

            <Button
              variant={protectedOnly ? 'vermilion' : 'secondary'}
              size="sm"
              leadingIcon={Lock}
              onClick={() => setProtectedOnly((prev) => !prev)}
            >
              仅看受保护
            </Button>
          </div>
          <div className={styles.toolbarRight}>
            {filtered.length} / {permissions.length}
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
        ) : (
          <div className={styles.permLayout}>
            <aside className={styles.permNav} aria-label="权限模块">
              <button
                type="button"
                className={[
                  styles.permModBtn,
                  selectedModule === 'all' ? styles.permModActive : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setSelectedModule('all')}
              >
                <span className={styles.permModLeft}>
                  <span
                    className={`${styles.swatchDot} ${styles.dotVermilion}`}
                  />
                  <span>全部模块</span>
                </span>
                <span className={styles.permModCount}>
                  {permissions.length}
                </span>
              </button>

              {moduleEntries.map((entry) => (
                <button
                  key={entry.label}
                  type="button"
                  className={[
                    styles.permModBtn,
                    selectedModule === entry.label ? styles.permModActive : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setSelectedModule(entry.label)}
                >
                  <span className={styles.permModLeft}>
                    <span
                      className={`${styles.swatchDot} ${DOT_CLASS[entry.tone]}`}
                    />
                    <span>{entry.label}</span>
                  </span>
                  <span className={styles.permModCount}>{entry.count}</span>
                </button>
              ))}
            </aside>

            <div className={styles.permList}>
              {filtered.length === 0 ? (
                <div style={{ gridColumn: '1 / -1' }}>
                  <EmptyState title="暂无匹配权限" />
                </div>
              ) : (
                filtered.map((perm) => {
                  const modLabel = permissionModuleLabel(perm.module)
                  const tone = toneForPermissionModule(perm.module)
                  const isSelected = selectedCode === perm.code
                  return (
                    <button
                      key={perm.code}
                      type="button"
                      className={[
                        styles.permCard,
                        isSelected ? styles.permCardSelected : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => openPermission(perm.code)}
                    >
                      <div className={styles.permHead}>
                        <span className={styles.permName}>{perm.name}</span>
                        {perm.protected ? (
                          <span
                            className={`${styles.chip} ${styles.toneMarigold}`}
                          >
                            受保护
                          </span>
                        ) : null}
                      </div>

                      <span className={styles.permCode}>{perm.code}</span>

                      <div className={styles.permFoot}>
                        <span className={styles.permMeta}>
                          <span
                            className={`${styles.swatchDot} ${DOT_CLASS[tone]}`}
                          />
                          {modLabel}
                        </span>
                        <span className={styles.codePill}>
                          {perm.role_count} 个角色
                        </span>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        )}
      </section>

      <Drawer
        open={Boolean(activePermission)}
        title={activePermission?.name ?? ''}
        subtitle={activePermission?.code}
        badge={
          activePermission?.protected ? (
            <span className={`${styles.chip} ${styles.toneMarigold}`}>
              受保护
            </span>
          ) : null
        }
        onClose={closePermission}
        footer={
          <>
            <span className={styles.mutedText}>点击角色前往配置矩阵</span>
            <Button variant="secondary" size="sm" onClick={closePermission}>
              完成
            </Button>
          </>
        }
      >
        {activePermission ? (
          <>
            <div className={styles.kvGrid}>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>所属模块</div>
                <div className={styles.kvVal}>
                  {permissionModuleLabel(activePermission.module)}
                </div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>授权角色数</div>
                <div className={`${styles.kvVal} ${styles.kvValMono}`}>
                  {listing ? listing.roles.length : activePermission.role_count}
                </div>
              </div>
            </div>

            {activePermission.description ? (
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>能力范围</div>
                <div className={styles.kvVal}>
                  {activePermission.description}
                </div>
              </div>
            ) : null}

            <div className={styles.drawerSection}>
              <div className={styles.sectionTitle}>
                <span>已授权角色</span>
              </div>
              {listingLoading ? (
                <Skeleton lines={3} />
              ) : !listing || listing.roles.length === 0 ? (
                <span className={styles.mutedText}>当前无角色拥有此权限</span>
              ) : (
                <div className={styles.timeline}>
                  {listing.roles.map((role) => (
                    <button
                      key={role.id}
                      type="button"
                      className={`${styles.timelineRow} ${styles.timelineRowClickable}`}
                      onClick={() =>
                        navigate(
                          `/app/settings/roles?role=${encodeURIComponent(role.id)}`,
                        )
                      }
                    >
                      <div>
                        <div className={styles.idPrimary}>
                          {role.display_name || role.name}
                        </div>
                        <div className={styles.idSub}>{role.name}</div>
                      </div>
                      <StatusBadge
                        tone={role.enabled ? 'success' : 'neutral'}
                        dot
                      >
                        {role.builtin ? '内置' : '自定义'}
                      </StatusBadge>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : null}
      </Drawer>
    </AccessWorkspace>
  )
}
