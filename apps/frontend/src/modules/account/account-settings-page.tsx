import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react'
import { KeyRound, LogOut, RotateCcw, Save } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  useTheme,
  useToast,
  type ThemePreference,
} from '@/design-system'
import { useAuth } from '@/modules/auth'
import { isApiError, userMessage } from '@/shared/api/errors'
import { formatShortTimestamp } from '@/shared/lib/date-time'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  changePassword,
  getProfile,
  listMyLogins,
  listSessions,
  revokeOtherSessions,
  revokeSession,
  updateProfile,
  type LoginDetails,
  type Profile,
  type SessionDetails,
} from './api'
import styles from './account-settings-page.module.css'

type AccountTab = 'profile' | 'security' | 'sessions' | 'preferences'

const TAB_OPTIONS = [
  { value: 'profile', label: '个人资料' },
  { value: 'security', label: '密码与安全' },
  { value: 'sessions', label: '登录会话' },
  { value: 'preferences', label: '界面偏好' },
] as const

const VALID_TABS = new Set<AccountTab>([
  'profile',
  'security',
  'sessions',
  'preferences',
])

function groupPermissions(permissions: string[]) {
  const buckets = [
    {
      name: 'AI 测试引擎',
      count: permissions.filter((code) => code.startsWith('ai:')).length,
      bar: styles.dotBerry ?? '',
    },
    {
      name: '身份与权限',
      count: permissions.filter(
        (code) =>
          code.startsWith('user:') ||
          code.startsWith('role:') ||
          code.startsWith('permission:'),
      ).length,
      bar: styles.dotVermilion ?? '',
    },
    {
      name: '平台治理与任务',
      count: permissions.filter(
        (code) =>
          code.startsWith('system:') ||
          code.startsWith('config:') ||
          code.startsWith('audit:') ||
          code.startsWith('task:') ||
          code.startsWith('frontend_asset:'),
      ).length,
      bar: styles.dotCobalt ?? '',
    },
    {
      name: '项目管理',
      count: permissions.filter((code) => code.startsWith('project:')).length,
      bar: styles.dotViridian ?? '',
    },
  ]
  return buckets.filter((item) => item.count > 0)
}

function ProfileFormCard({
  profile,
  onSaved,
}: {
  profile: Profile
  onSaved: (updated: Profile) => void
}) {
  const { toast } = useToast()
  const [displayName, setDisplayName] = useState(profile.display_name ?? '')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      const updated = await updateProfile(displayName.trim() || null)
      onSaved(updated)
      toast('个人资料已更新', 'success')
    } catch (caught) {
      toast(userMessage(caught, '更新个人资料失败。'), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={styles.card}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>基本资料</h2>
      </div>
      <form className={styles.cardBody} onSubmit={handleSubmit} noValidate>
        <Input label="登录账号" value={profile.username} disabled />
        <Input
          label="显示名称"
          value={displayName}
          placeholder="输入显示名称"
          maxLength={128}
          disabled={saving}
          onChange={(event) => setDisplayName(event.target.value)}
        />
        <div className={styles.formActions}>
          <Button
            type="submit"
            variant="vermilion"
            leadingIcon={Save}
            loading={saving}
          >
            保存资料
          </Button>
        </div>
      </form>
    </div>
  )
}

export function AccountSettingsPage() {
  useDocumentTitle('个人设置 · VERIX')
  const { state } = useAuth()
  const { preference, setTheme } = useTheme()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const authUser = state.status === 'authenticated' ? state.user : null

  const rawTab = searchParams.get('tab') as AccountTab | null
  const activeTab: AccountTab =
    rawTab && VALID_TABS.has(rawTab) ? rawTab : 'profile'

  const [profile, setProfile] = useState<Profile | null>(null)
  const [sessions, setSessions] = useState<SessionDetails[]>([])
  const [logins, setLogins] = useState<LoginDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<{
    message: string
    requestId?: string
  } | null>(null)
  const [tick, setTick] = useState(0)

  // Change password form state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passError, setPassError] = useState<string | null>(null)
  const [passSaving, setPassSaving] = useState(false)

  // Session actions
  const [busySessionId, setBusySessionId] = useState<string | null>(null)
  const [revokeAllOpen, setRevokeAllOpen] = useState(false)
  const [revokingAll, setRevokingAll] = useState(false)

  const reload = useCallback(() => {
    setTick((current) => current + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      getProfile(controller.signal),
      listSessions(controller.signal).catch(() => []),
      listMyLogins(controller.signal).catch(() => []),
    ])
      .then(([prof, sess, hist]) => {
        setProfile(prof)
        setSessions(sess)
        setLogins(hist)
        setError(null)
        setLoading(false)
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return
        setError({
          message: userMessage(caught, '无法加载账号信息。'),
          requestId: isApiError(caught) ? caught.requestId : undefined,
        })
        setLoading(false)
      })
    return () => controller.abort()
  }, [tick])

  const domainBuckets = useMemo(
    () => groupPermissions(authUser?.permissions ?? []),
    [authUser?.permissions],
  )

  const totalPermissions = authUser?.permissions.length ?? 0
  const maxBucket = Math.max(1, ...domainBuckets.map((item) => item.count))
  const otherSessions = sessions.filter((item) => !item.current)
  const displayName =
    profile?.display_name || profile?.username || authUser?.username || ''
  const avatarChar = (displayName || 'VX').slice(0, 1).toUpperCase()
  const lastLoginAt = logins[0]
    ? formatShortTimestamp(logins[0].occurred_at)
    : '—'

  function handleTabChange(next: AccountTab) {
    setSearchParams((prev) => {
      const updated = new URLSearchParams(prev)
      updated.set('tab', next)
      return updated
    })
  }

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentPassword) {
      setPassError('请输入当前密码。')
      return
    }
    if (newPassword.length < 15) {
      setPassError('新密码至少需要 15 位。')
      return
    }
    if (newPassword !== confirmPassword) {
      setPassError('两次输入的新密码不一致。')
      return
    }
    setPassError(null)
    setPassSaving(true)
    try {
      await changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      toast('密码已更新', 'success')
    } catch (caught) {
      const msg = userMessage(caught, '更新密码失败，请检查当前密码。')
      setPassError(msg)
      toast(msg, 'error')
    } finally {
      setPassSaving(false)
    }
  }

  async function handleRevokeSession(id: string) {
    setBusySessionId(id)
    try {
      await revokeSession(id)
      toast('已下线目标会话', 'success')
      reload()
    } catch (caught) {
      toast(userMessage(caught, '下线会话失败。'), 'error')
    } finally {
      setBusySessionId(null)
    }
  }

  async function handleRevokeOthers() {
    setRevokingAll(true)
    try {
      await revokeOtherSessions()
      setRevokeAllOpen(false)
      toast('已下线其余全部会话', 'success')
      reload()
    } catch (caught) {
      toast(userMessage(caught, '批量下线失败。'), 'error')
    } finally {
      setRevokingAll(false)
    }
  }

  function applyTheme(next: ThemePreference) {
    setTheme(next)
    toast(
      next === 'platform' ? '已恢复平台默认主题' : '外观偏好已更新',
      'success',
    )
  }

  const passStrengthPct = Math.min(
    100,
    Math.round((newPassword.length / 15) * 100),
  )
  const passStrong = newPassword.length >= 15

  return (
    <div className={styles.page}>
      <section className={styles.banner} aria-label="当前账号概览">
        <div className={styles.bannerInner}>
          <div className={styles.bannerLeft}>
            <span className={styles.avatarXl} aria-hidden="true">
              {avatarChar}
            </span>
            <div>
              <div className={styles.bannerNameRow}>
                <h1 className={styles.bannerName}>
                  {displayName || '个人设置'}
                </h1>
                <span className={styles.inkBadge}>
                  {authUser?.is_admin ? '平台管理员' : '成员账号'}
                </span>
              </div>
              <div className={styles.bannerHandle}>
                @{profile?.username ?? authUser?.username ?? '—'}
                {authUser?.id ? ` · ${authUser.id.slice(0, 18)}` : ''}
              </div>
            </div>
          </div>

          <div className={styles.bannerMetrics}>
            <div className={styles.bannerStat}>
              <div className={styles.bannerStatKey}>已授权限</div>
              <div className={styles.bannerStatVal}>{totalPermissions}</div>
            </div>
            <div className={styles.bannerStat}>
              <div className={styles.bannerStatKey}>活跃会话</div>
              <div className={styles.bannerStatVal}>{sessions.length}</div>
            </div>
            <div className={styles.bannerStat}>
              <div className={styles.bannerStatKey}>最近登录</div>
              <div
                className={`${styles.bannerStatVal} ${styles.bannerStatValCompact}`}
              >
                {lastLoginAt}
              </div>
            </div>
          </div>
        </div>

        <div className={styles.pigmentStrip} aria-hidden="true">
          <span className={styles.dotVermilion} />
          <span className={styles.dotCobalt} />
          <span className={styles.dotViridian} />
          <span className={styles.dotMarigold} />
          <span className={styles.dotBerry} />
        </div>
      </section>

      <SegmentedControl
        options={TAB_OPTIONS}
        value={activeTab}
        onChange={handleTabChange}
        ariaLabel="个人设置分区"
      />

      {error ? (
        <div className={styles.card}>
          <div className={styles.cardBody}>
            <ErrorState
              title={error.message}
              requestId={error.requestId}
              onRetry={() => {
                setLoading(true)
                reload()
              }}
            />
          </div>
        </div>
      ) : loading ? (
        <div className={styles.card}>
          <div className={styles.cardBody}>
            <Skeleton lines={5} />
          </div>
        </div>
      ) : activeTab === 'profile' ? (
        <div className={styles.grid2}>
          {profile ? (
            <ProfileFormCard
              key={`${profile.username}-${profile.display_name ?? ''}`}
              profile={profile}
              onSaved={(updated) => setProfile(updated)}
            />
          ) : null}

          <div className={styles.card}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>当前权限范围</h2>
              <StatusBadge tone="success" dot>
                {totalPermissions} 项生效
              </StatusBadge>
            </div>
            <div className={styles.cardBody}>
              {domainBuckets.length === 0 ? (
                <EmptyState title="暂无已分配权限" size="compact" />
              ) : (
                domainBuckets.map((bucket) => (
                  <div key={bucket.name} className={styles.domainRow}>
                    <div className={styles.domainTop}>
                      <span className={styles.domainLabel}>
                        <span className={`${styles.dot} ${bucket.bar}`} />
                        {bucket.name}
                      </span>
                      <span className={styles.mono}>{bucket.count} 项</span>
                    </div>
                    <div className={styles.track}>
                      <div
                        className={`${styles.fill} ${bucket.bar}`}
                        style={{
                          width: `${Math.round((bucket.count / maxBucket) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : activeTab === 'security' ? (
        <div className={styles.grid2}>
          <div className={styles.card}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>修改密码</h2>
            </div>
            <form
              className={styles.cardBody}
              onSubmit={handlePasswordSubmit}
              noValidate
            >
              {passError ? (
                <div className={styles.errorBox} role="alert">
                  {passError}
                </div>
              ) : null}
              <Input
                label="当前密码"
                type="password"
                passwordToggle
                autoComplete="current-password"
                value={currentPassword}
                disabled={passSaving}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
              <Input
                label="新密码（至少 15 位）"
                type="password"
                passwordToggle
                autoComplete="new-password"
                value={newPassword}
                disabled={passSaving}
                onChange={(event) => setNewPassword(event.target.value)}
              />
              <div className={styles.strengthRow}>
                <div className={`${styles.track} ${styles.strengthTrack}`}>
                  <div
                    className={`${styles.fill} ${passStrong ? styles.dotViridian : styles.dotMarigold}`}
                    style={{ width: `${passStrengthPct}%` }}
                  />
                </div>
                <span
                  className={[styles.mono, passStrong ? styles.strengthOk : '']
                    .filter(Boolean)
                    .join(' ')}
                >
                  {newPassword.length} / 15
                </span>
              </div>
              <Input
                label="确认新密码"
                type="password"
                passwordToggle
                autoComplete="new-password"
                value={confirmPassword}
                disabled={passSaving}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
              <div className={styles.formActions}>
                <Button
                  type="submit"
                  variant="vermilion"
                  leadingIcon={KeyRound}
                  loading={passSaving}
                >
                  更新密码
                </Button>
              </div>
            </form>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHead}>
              <h2 className={styles.cardTitle}>本人最近登录</h2>
            </div>
            <div className={styles.cardBody}>
              {logins.length === 0 ? (
                <EmptyState title="暂无登录记录" size="compact" />
              ) : (
                <div className={styles.timeline}>
                  {logins.slice(0, 10).map((entry) => (
                    <div key={entry.occurred_at} className={styles.loginRow}>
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
          </div>
        </div>
      ) : activeTab === 'sessions' ? (
        <div className={styles.card}>
          <div className={styles.cardHead}>
            <div className={styles.cardHeadLeft}>
              <h2 className={styles.cardTitle}>活跃登录会话</h2>
              <StatusBadge tone="success" dot>
                {sessions.length} 个会话
              </StatusBadge>
            </div>
            {otherSessions.length > 0 ? (
              <Button
                variant="danger"
                size="sm"
                leadingIcon={LogOut}
                onClick={() => setRevokeAllOpen(true)}
              >
                下线其余 {otherSessions.length} 个会话
              </Button>
            ) : null}
          </div>

          {sessions.length === 0 ? (
            <div className={styles.cardBody}>
              <EmptyState title="暂无活跃会话" size="compact" />
            </div>
          ) : (
            <div>
              {sessions.map((session) => (
                <div key={session.id} className={styles.sessionRow}>
                  <span
                    className={[
                      styles.sessionSpine,
                      session.current ? styles.sessionSpineCurrent : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-hidden="true"
                  />
                  <div>
                    <div className={styles.sessionIdRow}>
                      <span className={styles.sessionId}>
                        {session.id.slice(0, 13)}
                      </span>
                      <StatusBadge
                        tone={session.current ? 'success' : 'neutral'}
                        dot
                      >
                        {session.current ? '当前会话' : '其他设备'}
                      </StatusBadge>
                    </div>
                    <div className={styles.sessionMeta}>
                      签发 {formatShortTimestamp(session.created_at)} · 过期{' '}
                      {formatShortTimestamp(session.expires_at)}
                    </div>
                  </div>
                  {session.current ? (
                    <span className={styles.mono}>使用中</span>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={busySessionId === session.id}
                      onClick={() => void handleRevokeSession(session.id)}
                    >
                      下线
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className={styles.card}>
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle}>外观主题</h2>
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={RotateCcw}
              onClick={() => applyTheme('platform')}
            >
              恢复平台默认
            </Button>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.themeGrid}>
              <button
                type="button"
                className={[
                  styles.themeCard,
                  preference === 'light' ? styles.themeCardSelected : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => applyTheme('light')}
              >
                <div
                  className={`${styles.miniCanvas} ${styles.miniLight}`}
                  aria-hidden="true"
                >
                  <div className={styles.miniRailLight}>
                    <span className={styles.miniBarAccent} />
                    <span className={styles.miniBarMuted} />
                    <span className={styles.miniBarMuted} />
                  </div>
                  <div className={styles.miniBody}>
                    <div className={styles.miniInkBox} />
                    <div className={styles.miniSurface} />
                  </div>
                </div>
                <div className={styles.themeLabelRow}>
                  <span>浅色暖瓷</span>
                  {preference === 'light' ? (
                    <StatusBadge tone="success" dot>
                      当前
                    </StatusBadge>
                  ) : null}
                </div>
              </button>

              <button
                type="button"
                className={[
                  styles.themeCard,
                  preference === 'dark' ? styles.themeCardSelected : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => applyTheme('dark')}
              >
                <div
                  className={`${styles.miniCanvas} ${styles.miniDark}`}
                  aria-hidden="true"
                >
                  <div className={styles.miniRailDark}>
                    <span className={styles.miniBarAccent} />
                    <span className={styles.miniBarMuted} />
                    <span className={styles.miniBarMuted} />
                  </div>
                  <div className={styles.miniBody}>
                    <div className={styles.miniInkElev} />
                    <div className={styles.miniSurfaceDark} />
                  </div>
                </div>
                <div className={styles.themeLabelRow}>
                  <span>碳墨暗色</span>
                  {preference === 'dark' ? (
                    <StatusBadge tone="success" dot>
                      当前
                    </StatusBadge>
                  ) : null}
                </div>
              </button>

              <button
                type="button"
                className={[
                  styles.themeCard,
                  preference === 'system' ? styles.themeCardSelected : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => applyTheme('system')}
              >
                <div
                  className={`${styles.miniCanvas} ${styles.miniSplit}`}
                  aria-hidden="true"
                >
                  <div className={styles.miniRailLight}>
                    <span className={styles.miniBarCobalt} />
                    <span className={styles.miniBarMuted} />
                  </div>
                  <div className={styles.miniBody}>
                    <div className={styles.miniInkElev} />
                    <div className={styles.miniSurfaceSplit} />
                  </div>
                </div>
                <div className={styles.themeLabelRow}>
                  <span>跟随系统</span>
                  {preference === 'system' ? (
                    <StatusBadge tone="success" dot>
                      当前
                    </StatusBadge>
                  ) : null}
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      <Dialog
        open={revokeAllOpen}
        title="下线其余全部会话"
        onClose={() => setRevokeAllOpen(false)}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={revokingAll}
              onClick={() => setRevokeAllOpen(false)}
            >
              取消
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={revokingAll}
              onClick={() => void handleRevokeOthers()}
            >
              确认下线
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          确认立即终止其余 {otherSessions.length}{' '}
          个登录会话吗？当前设备将保持登录状态。
        </p>
      </Dialog>
    </div>
  )
}
