import { useCallback, useEffect, useMemo, useState } from 'react'
import { RotateCcw, Save } from 'lucide-react'

import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  useToast,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError, userMessage } from '@/shared/api/errors'
import { usePlatformConfig } from '@/shared/config/platform-config'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  CHOICE_LABELS,
  CONFIG_LABELS,
  configuration,
  updateConfiguration,
  type ConfigChange,
  type Configuration,
  type Definition,
} from './api'
import { PlatformWorkspace } from './platform-workspace'
import styles from './platform-workspace.module.css'

type SectionMode = 'general' | 'security'

function matchesMode(def: Definition, mode: SectionMode): boolean {
  if (mode === 'security') return def.group === 'security'
  return def.group === 'platform' || def.group === 'defaults'
}

function ConfigSectionPage({ mode }: { mode: SectionMode }) {
  useDocumentTitle(
    mode === 'security' ? '认证与安全 · VERIX' : '系统参数 · VERIX',
  )
  const { state } = useAuth()
  const { toast } = useToast()
  const platformConfig = usePlatformConfig()

  const authUser = state.status === 'authenticated' ? state.user : null
  const canUpdate = hasPermission(authUser, 'config:update')

  const [config, setConfig] = useState<Configuration | null>(null)
  const [draft, setDraft] = useState<Record<string, string | number>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [error, setError] = useState<{
    message: string
    requestId?: string
  } | null>(null)
  const [tick, setTick] = useState(0)

  const reload = useCallback(() => {
    setTick((current) => current + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    configuration(controller.signal)
      .then((data) => {
        setConfig(data)
        setDraft(data.values)
        setError(null)
        setLoading(false)
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return
        setError({
          message: userMessage(caught, '无法加载系统配置。'),
          requestId: isApiError(caught) ? caught.requestId : undefined,
        })
        setLoading(false)
      })
    return () => controller.abort()
  }, [tick])

  const entries = useMemo(() => {
    if (!config) return []
    return Object.entries(config.definitions).filter(([, def]) =>
      matchesMode(def, mode),
    )
  }, [config, mode])

  const pendingChanges = useMemo(() => {
    if (!config) return {} as Record<string, ConfigChange>
    const changes: Record<string, ConfigChange> = {}
    for (const [key] of entries) {
      const nextValue = draft[key]
      const currentValue = config.values[key]
      if (nextValue !== undefined && nextValue !== currentValue) {
        changes[key] = nextValue
      }
    }
    return changes
  }, [config, draft, entries])

  const dirtyKeys = Object.keys(pendingChanges)
  const isDirty = dirtyKeys.length > 0

  async function commitSave(confirmSecurity: boolean) {
    if (!config || !isDirty) return
    setSaving(true)
    try {
      const updated = await updateConfiguration(
        config.version,
        pendingChanges,
        confirmSecurity,
      )
      setConfig(updated)
      setDraft(updated.values)
      setConfirmOpen(false)
      platformConfig.reload()
      toast(`配置已保存（v${updated.version}）`, 'success')
    } catch (caught) {
      toast(userMessage(caught, '保存配置失败，请刷新后重试。'), 'error')
    } finally {
      setSaving(false)
    }
  }

  function handleSaveClick() {
    if (mode === 'security') {
      setConfirmOpen(true)
      return
    }
    void commitSave(false)
  }

  const loginAttempts = Number(draft.login_attempts ?? 5)
  const previewName = String(
    draft.platform_name ?? config?.values.platform_name ?? 'VERIX',
  )
  const previewTheme = String(draft.default_theme ?? 'light')
  const previewLocale = String(draft.default_locale ?? 'zh-CN')
  const previewDensity = String(draft.default_density ?? 'standard')

  return (
    <PlatformWorkspace
      actions={
        canUpdate && isDirty ? (
          <>
            <Button
              variant="secondary"
              leadingIcon={RotateCcw}
              disabled={saving}
              onClick={() => {
                if (config) setDraft(config.values)
              }}
            >
              放弃更改
            </Button>
            <Button
              variant="vermilion"
              leadingIcon={Save}
              loading={saving}
              onClick={handleSaveClick}
            >
              保存变更 ({dirtyKeys.length})
            </Button>
          </>
        ) : config ? (
          <span className={styles.codePill}>配置版本 v{config.version}</span>
        ) : null
      }
    >
      {error ? (
        <div className={`${styles.card} ${styles.pad}`}>
          <ErrorState
            title={error.message}
            requestId={error.requestId}
            onRetry={reload}
          />
        </div>
      ) : loading ? (
        <div className={`${styles.card} ${styles.pad}`}>
          <Skeleton lines={5} />
        </div>
      ) : entries.length === 0 ? (
        <div className={`${styles.card} ${styles.pad}`}>
          <EmptyState title="当前分组暂无可配置项" />
        </div>
      ) : (
        <>
          {mode === 'security' ? (
            <section className={styles.grid3} aria-label="安全策略概览">
              <div
                className={`${styles.card} ${styles.cardInk} ${styles.metricPad}`}
              >
                <div className={styles.metricTop}>
                  <span>登录失败阈值</span>
                  <span className={styles.inkBadgeOk}>已启用</span>
                </div>
                <div className={styles.metricVal}>
                  {loginAttempts}
                  <span className={styles.metricDenom}> 次锁定</span>
                </div>
                <div className={styles.track}>
                  <div
                    className={`${styles.fill} ${styles.dotInkSuccess}`}
                    style={{ width: `${Math.min(100, loginAttempts * 10)}%` }}
                  />
                </div>
              </div>
              <div className={`${styles.card} ${styles.metricPad}`}>
                <div className={styles.metricTop}>
                  <span>会话凭据策略</span>
                  <StatusBadge tone="info" dot>
                    HttpOnly
                  </StatusBadge>
                </div>
                <div
                  className={`${styles.metricVal} ${styles.metricValCompact}`}
                >
                  Cookie + CSRF
                </div>
                <div className={styles.track}>
                  <div
                    className={`${styles.fill} ${styles.dotCobalt}`}
                    style={{ width: '100%' }}
                  />
                </div>
              </div>
              <div className={`${styles.card} ${styles.metricPad}`}>
                <div className={styles.metricTop}>
                  <span>一次性恢复码</span>
                  <StatusBadge tone="warning" dot>
                    单次有效
                  </StatusBadge>
                </div>
                <div className={styles.metricVal}>
                  30<span className={styles.metricDenomLight}> 分钟</span>
                </div>
                <div className={styles.track}>
                  <div
                    className={`${styles.fill} ${styles.dotMarigold}`}
                    style={{ width: '100%' }}
                  />
                </div>
              </div>
            </section>
          ) : null}

          <div className={mode === 'general' ? styles.gridConfig : undefined}>
            <section className={`${styles.card} ${styles.cfgList}`}>
              {entries.map(([key, def]) => {
                const value = draft[key] ?? def.default
                const modified =
                  config !== null && draft[key] !== config.values[key]
                const label = CONFIG_LABELS[key] ?? key

                return (
                  <div key={key} className={styles.cfgRow}>
                    <div>
                      <div className={styles.cfgLabel}>
                        <span>{label}</span>
                        {modified ? (
                          <StatusBadge tone="running">已修改</StatusBadge>
                        ) : null}
                      </div>
                      <div className={styles.cfgKey}>{key}</div>
                    </div>

                    <div className={styles.cfgControl}>
                      {def.kind === 'choice' ? (
                        <SegmentedControl
                          size="sm"
                          ariaLabel={label}
                          options={def.choices.map((choice) => ({
                            value: choice,
                            label: CHOICE_LABELS[choice] ?? choice,
                          }))}
                          value={String(value)}
                          onChange={(next) => {
                            if (!canUpdate) return
                            setDraft((prev) => ({ ...prev, [key]: next }))
                          }}
                        />
                      ) : def.kind === 'integer' ? (
                        <>
                          <input
                            type="range"
                            className={styles.rangeInput}
                            min={def.min_value ?? 1}
                            max={def.max_value ?? 20}
                            value={Number(value)}
                            disabled={!canUpdate || saving}
                            aria-label={label}
                            onChange={(event) =>
                              setDraft((prev) => ({
                                ...prev,
                                [key]: Number(event.target.value),
                              }))
                            }
                          />
                          <span className={styles.codePill}>{value}</span>
                        </>
                      ) : (
                        <Input
                          aria-label={label}
                          value={String(value)}
                          maxLength={def.max_length ?? 64}
                          disabled={!canUpdate || saving}
                          onChange={(event) =>
                            setDraft((prev) => ({
                              ...prev,
                              [key]: event.target.value,
                            }))
                          }
                        />
                      )}
                    </div>
                  </div>
                )
              })}
            </section>

            {mode === 'general' ? (
              <aside
                className={`${styles.card} ${styles.cardInk} ${styles.metricPad}`}
              >
                <div className={styles.metricTop}>
                  <span>实时生效预览</span>
                  <span className={styles.inkBadgeOk}>
                    v{config?.version ?? 0}
                  </span>
                </div>
                <div className={styles.previewBox}>
                  <div className={styles.previewBrand}>
                    <span className={styles.previewMark} aria-hidden="true" />
                    <span>{previewName || 'VERIX'}</span>
                  </div>
                  <div className={styles.previewMeta}>
                    <span>theme: {previewTheme}</span>
                    <span>·</span>
                    <span>locale: {previewLocale}</span>
                    <span>·</span>
                    <span>density: {previewDensity}</span>
                  </div>
                </div>
                <div className={styles.pigmentStrip} aria-hidden="true">
                  <span className={styles.dotVermilion} />
                  <span className={styles.dotCobalt} />
                  <span className={styles.dotViridian} />
                  <span className={styles.dotMarigold} />
                  <span className={styles.dotBerry} />
                </div>
              </aside>
            ) : null}
          </div>
        </>
      )}

      <Dialog
        open={confirmOpen}
        title="确认修改安全策略"
        onClose={() => setConfirmOpen(false)}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={saving}
              onClick={() => setConfirmOpen(false)}
            >
              取消
            </Button>
            <Button
              variant="vermilion"
              size="sm"
              loading={saving}
              onClick={() => void commitSave(true)}
            >
              确认生效
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          安全参数变更将立即影响全平台认证行为。确认提交本次 {dirtyKeys.length}{' '}
          项变更吗？
        </p>
      </Dialog>
    </PlatformWorkspace>
  )
}

export function GeneralSettingsPage() {
  return <ConfigSectionPage mode="general" />
}

export function SecuritySettingsPage() {
  return <ConfigSectionPage mode="security" />
}
