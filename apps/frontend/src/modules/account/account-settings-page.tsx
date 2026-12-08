import {
  AlertCircle,
  ArrowUpRight,
  Check,
  ChevronRight,
  KeyRound,
  Laptop,
  LogOut,
  Monitor,
  Palette,
  Shield,
  ShieldCheck,
  ShieldX,
  UserRound,
} from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { useBlocker, useSearchParams } from 'react-router-dom'

import {
  Alert,
  Button,
  CommandPalette,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  PasswordInput,
  Skeleton,
  StatusBadge,
  Surface,
  useTheme,
  useToast,
  type ThemePreference,
} from '@/design-system'
import { useAuth } from '@/modules/auth'
import { isApiError } from '@/shared/api'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  changePassword,
  getSharedProfile,
  listMyLogins,
  listSessions,
  revokeOtherSessions,
  revokeSession,
  updateProfile,
  type Profile,
  type SessionDetails,
} from './api'
import styles from './account-settings-page.module.css'

const SECTIONS = [
  { id: 'profile', label: '个人资料', icon: UserRound, tone: 'information' },
  { id: 'security', label: '账户安全', icon: KeyRound, tone: 'warning' },
  { id: 'preferences', label: '界面偏好', icon: Palette, tone: 'intelligence' },
  { id: 'sessions', label: '登录会话', icon: Laptop, tone: 'success' },
  { id: 'access', label: '我的权限', icon: ShieldCheck, tone: 'information' },
] as const

type Section = (typeof SECTIONS)[number]['id']

type StudioDraftContextValue = {
  setDirty: (dirty: boolean) => void
  registerDiscard: (discard: () => void) => void
}

const StudioDraftContext = createContext<StudioDraftContextValue | null>(null)

function useStudioDraft(dirty: boolean, discard: () => void) {
  const context = useContext(StudioDraftContext)

  useEffect(() => {
    if (!context) return
    context.registerDiscard(discard)
  }, [context, discard])

  useEffect(() => {
    if (!context) return
    context.setDirty(dirty)
    return () => context.setDirty(false)
  }, [context, dirty])
}

export function AccountSettingsPage() {
  useDocumentTitle('个人设置 · VERIX')
  const [params, setParams] = useSearchParams()
  const requested = params.get('section') as Section | null
  const section: Section = SECTIONS.some((item) => item.id === requested)
    ? requested!
    : 'profile'
  const [dirty, setDirty] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const discardRef = useRef<() => void>(() => {})
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  )

  useEffect(() => {
    if (!dirty) return
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const registerDiscard = useCallback((discard: () => void) => {
    discardRef.current = discard
  }, [])
  const contextValue = useMemo(
    () => ({ setDirty, registerDiscard }),
    [registerDiscard],
  )

  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== 'k'
      ) {
        return
      }
      event.preventDefault()
      setPaletteOpen(true)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  function openSection(next: Section) {
    if (next === section) return
    setParams({ section: next })
  }

  function discardAndLeave() {
    discardRef.current?.()
    blocker.proceed?.()
  }

  return (
    <StudioDraftContext.Provider value={contextValue}>
      <div className={styles.page}>
        <header className={styles.heading}>
          <h1>个人设置</h1>
        </header>

        <div className={styles.workspace}>
          <nav className={styles.local} aria-label="个人设置分类">
            {SECTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={styles.localButton}
                data-active={section === item.id || undefined}
                aria-current={section === item.id ? 'page' : undefined}
                onClick={() => openSection(item.id)}
              >
                <span className={styles.localIcon} data-tone={item.tone}>
                  <item.icon size={18} aria-hidden="true" />
                </span>
                <span>{item.label}</span>
                <ChevronRight
                  size={14}
                  className={styles.localChevron}
                  aria-hidden="true"
                />
              </button>
            ))}
          </nav>

          <section className={styles.content} aria-label="个人设置内容">
            {section === 'profile' ? (
              <ProfileSection onOpenSection={openSection} />
            ) : section === 'security' ? (
              <SecuritySection />
            ) : section === 'preferences' ? (
              <PreferencesSection />
            ) : section === 'sessions' ? (
              <SessionsSection />
            ) : (
              <AccessSection />
            )}
          </section>
        </div>
      </div>

      <CommandPalette
        open={paletteOpen}
        items={SECTIONS.map((item) => ({
          id: item.id,
          label: item.label,
          to: `?section=${item.id}`,
          icon: item.icon,
          keywords: ['个人设置', item.label],
        }))}
        kicker=""
        placeholder="搜索个人设置…"
        onSelect={(item) => openSection(item.id as Section)}
        onClose={() => setPaletteOpen(false)}
      />

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="放弃未保存的修改？"
        description="离开后，本次修改不会保留。"
        confirmLabel="放弃修改"
        cancelLabel="继续编辑"
        tone="danger"
        onConfirm={discardAndLeave}
        onClose={() => blocker.reset?.()}
      />
    </StudioDraftContext.Provider>
  )
}

function ProfileSection({
  onOpenSection,
}: {
  onOpenSection: (section: Section) => void
}) {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const profile = useApiResource(
    `account-profile:${user?.id ?? 'anonymous'}`,
    () => getSharedProfile(user?.id ?? ''),
    Boolean(user),
  )

  if (profile.status === 'loading') {
    return (
      <Surface className={styles.panel}>
        <div className={styles.panelBody}>
          <Skeleton lines={6} />
        </div>
      </Surface>
    )
  }
  if (profile.status === 'error') {
    return (
      <Surface className={styles.panel}>
        <div className={styles.panelBody}>
          <ErrorState
            title="个人资料加载失败"
            description={profile.error.message}
            onRetry={profile.reload}
          />
        </div>
      </Surface>
    )
  }
  if (!user || !profile.data) {
    return (
      <EmptyState
        size="compact"
        icon={ShieldX}
        title="无法读取当前账号"
        description="请重新登录。"
      />
    )
  }

  return (
    <ProfileForm
      key={`${profile.data.username}:${profile.data.display_name ?? ''}`}
      profile={profile.data}
      user={user}
      onChanged={() => profile.reload()}
      onOpenSection={onOpenSection}
    />
  )
}

function ProfileForm({
  profile,
  user,
  onChanged,
  onOpenSection,
}: {
  profile: Profile
  user: {
    id: string
    username: string
    is_admin: boolean
    permissions: string[]
  }
  onChanged: () => void
  onOpenSection: (section: Section) => void
}) {
  const { toast } = useToast()
  const [displayName, setDisplayName] = useState(profile.display_name ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const dirty = displayName.trim() !== (profile.display_name ?? '')
  const roleLabel = user.is_admin ? '超级管理员' : '成员'

  function discard() {
    setDisplayName(profile.display_name ?? '')
    setError(null)
  }

  useStudioDraft(dirty, discard)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== 's'
      ) {
        return
      }
      event.preventDefault()
      if (dirty && !saving) formRef.current?.requestSubmit()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [dirty, saving])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const next = displayName.trim()
    if (next.length > 100) {
      setError('显示名称不能超过 100 个字符。')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const saved = await updateProfile(next || null)
      window.dispatchEvent(
        new CustomEvent('verix:profile-updated', { detail: saved }),
      )
      setDisplayName(saved.display_name ?? '')
      toast({ tone: 'success', title: '个人资料已保存' })
      onChanged()
    } catch (caught) {
      setError(isApiError(caught) ? caught.message : '个人资料保存失败。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={styles.stack}>
      <Surface className={styles.identity}>
        <div className={styles.person}>
          <span className={styles.avatar} aria-hidden="true">
            {profile.username.slice(0, 1).toUpperCase() || 'O'}
          </span>
          <div className={styles.identityCopy}>
            <h2>{profile.display_name || profile.username}</h2>
            <span className={styles.mono}>{user.id}</span>
            <div className={styles.chips}>
              <StatusBadge tone="success">当前账号</StatusBadge>
              <StatusBadge tone={user.is_admin ? 'intelligence' : 'neutral'}>
                {roleLabel}
              </StatusBadge>
            </div>
          </div>
        </div>
        <button
          type="button"
          className={styles.permissionLink}
          onClick={() => onOpenSection('access')}
        >
          <KeyRound size={16} aria-hidden="true" />
          我的权限
          <ArrowUpRight size={14} aria-hidden="true" />
        </button>
      </Surface>

      <Surface className={styles.panel}>
        <div className={styles.panelHead}>
          <h2>基本信息</h2>
        </div>
        <form ref={formRef} className={styles.form} onSubmit={save} noValidate>
          <div className={styles.panelBody}>
            <div className={styles.formGrid}>
              <FormField
                id="display-name"
                label="显示名称"
                hint="留空时显示登录名。"
              >
                <Input
                  value={displayName}
                  onChange={(event) => {
                    setDisplayName(event.target.value)
                    setError(null)
                  }}
                  maxLength={100}
                  autoComplete="name"
                  disabled={saving}
                />
              </FormField>
              <FormField id="username" label="用户名">
                <Input value={profile.username} readOnly />
              </FormField>
              <FormField id="user-id" label="用户编号">
                <Input value={user.id} readOnly />
              </FormField>
              <FormField id="account-type" label="账号类型">
                <Input value={roleLabel} readOnly />
              </FormField>
            </div>
            {error ? (
              <Alert tone="danger" title="保存失败" description={error} />
            ) : null}
          </div>
          <div className={styles.formFoot}>
            {dirty ? (
              <span className={styles.dirty}>
                <AlertCircle size={14} aria-hidden="true" />
                未保存修改
              </span>
            ) : (
              <span />
            )}
            <div className={styles.actions}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={discard}
                disabled={!dirty || saving}
              >
                重置
              </Button>
              <Button
                type="submit"
                size="sm"
                loading={saving}
                disabled={!dirty}
              >
                保存修改
              </Button>
            </div>
          </div>
        </form>
      </Surface>

      <div className={styles.quickGrid}>
        <button
          type="button"
          className={styles.quick}
          onClick={() => onOpenSection('security')}
        >
          <span className={styles.quickLeft}>
            <span className={styles.symbol} data-tone="warning">
              <Shield size={18} aria-hidden="true" />
            </span>
            <span>
              <strong>账户安全</strong>
              <span className={styles.quickHint}>修改密码</span>
            </span>
          </span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={styles.quick}
          onClick={() => onOpenSection('sessions')}
        >
          <span className={styles.quickLeft}>
            <span className={styles.symbol} data-tone="success">
              <Monitor size={18} aria-hidden="true" />
            </span>
            <span>
              <strong>登录会话</strong>
              <span className={styles.quickHint}>查看与撤销活动会话</span>
            </span>
          </span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

function SecuritySection() {
  const { toast } = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<{
    current?: string
    next?: string
    confirm?: string
  }>({})
  const [saving, setSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const dirty = Boolean(currentPassword || newPassword || confirmPassword)

  function discard() {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setErrors({})
    setFormError(null)
  }

  useStudioDraft(dirty, discard)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== 's'
      ) {
        return
      }
      event.preventDefault()
      if (dirty && !saving && !confirming) formRef.current?.requestSubmit()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [confirming, dirty, saving])

  function validate() {
    const nextErrors: typeof errors = {}
    if (!currentPassword) nextErrors.current = '请输入当前密码。'
    if (newPassword.length < 15) nextErrors.next = '新密码至少 15 个字符。'
    else if (newPassword.length > 1024)
      nextErrors.next = '新密码不能超过 1024 个字符。'
    if (!confirmPassword) nextErrors.confirm = '请再次输入新密码。'
    else if (confirmPassword !== newPassword)
      nextErrors.confirm = '两次输入的新密码不一致。'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      const first = nextErrors.current
        ? 'current-password'
        : nextErrors.next
          ? 'new-password'
          : 'confirm-password'
      document.getElementById(first)?.focus()
      return false
    }
    return true
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setFormError(null)
    if (!validate()) return
    setConfirming(true)
  }

  async function performChange() {
    if (saving) return
    setSaving(true)
    setFormError(null)
    try {
      await changePassword({ currentPassword, newPassword })
      discard()
      setConfirming(false)
      toast({
        tone: 'success',
        title: '密码已更新',
        description: '其他会话已按既有安全策略处理。',
      })
    } catch (caught) {
      setConfirming(false)
      const message =
        isApiError(caught) && caught.status === 400
          ? '当前密码不正确，或新密码不符合要求。'
          : isApiError(caught)
            ? caught.message
            : '密码修改失败。'
      setFormError(message)
      setErrors({ current: message })
      document.getElementById('current-password')?.focus()
    } finally {
      setSaving(false)
    }
  }

  const lengthOk = newPassword.length >= 15 && newPassword.length <= 1024

  return (
    <div className={styles.stack}>
      <Surface className={styles.panel}>
        <div className={styles.panelHead}>
          <h2>修改密码</h2>
          <span className={styles.symbol} data-tone="warning">
            <KeyRound size={18} aria-hidden="true" />
          </span>
        </div>
        <form ref={formRef} className={styles.form} onSubmit={submit}>
          <div className={styles.panelBody}>
            <div className={styles.passwordGrid}>
              <FormField
                id="current-password"
                label="当前密码"
                required
                error={errors.current}
              >
                <PasswordInput
                  value={currentPassword}
                  onChange={(event) => {
                    setCurrentPassword(event.target.value)
                    setErrors((value) => ({ ...value, current: undefined }))
                    setFormError(null)
                  }}
                  autoComplete="current-password"
                  disabled={saving}
                />
              </FormField>
              <div className={styles.passwordPair}>
                <FormField
                  id="new-password"
                  label="新密码"
                  required
                  error={errors.next}
                  hint="至少 15 个字符，最多 1024 个字符。"
                >
                  <PasswordInput
                    value={newPassword}
                    onChange={(event) => {
                      setNewPassword(event.target.value)
                      setErrors((value) => ({ ...value, next: undefined }))
                      setFormError(null)
                    }}
                    autoComplete="new-password"
                    maxLength={1024}
                    disabled={saving}
                  />
                </FormField>
                <FormField
                  id="confirm-password"
                  label="确认新密码"
                  required
                  error={errors.confirm}
                >
                  <PasswordInput
                    value={confirmPassword}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value)
                      setErrors((value) => ({ ...value, confirm: undefined }))
                      setFormError(null)
                    }}
                    autoComplete="new-password"
                    maxLength={1024}
                    disabled={saving}
                  />
                </FormField>
              </div>
              <div className={styles.rules}>
                <span className={styles.rule} data-ok={lengthOk || undefined}>
                  {lengthOk ? <Check size={13} aria-hidden="true" /> : null}
                  15–1024 个字符
                </span>
                <span className={styles.ruleHint}>
                  密码仅用于本次提交，不会保存在本地。
                </span>
              </div>
              {formError ? (
                <Alert
                  tone="danger"
                  title="无法修改密码"
                  description={formError}
                />
              ) : null}
            </div>
          </div>
          <div className={styles.formFoot}>
            {dirty ? (
              <span className={styles.dirty}>
                <AlertCircle size={14} aria-hidden="true" />
                未保存修改
              </span>
            ) : (
              <span />
            )}
            <div className={styles.actions}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={discard}
                disabled={!dirty || saving}
              >
                重置
              </Button>
              <Button
                type="submit"
                size="sm"
                loading={saving}
                disabled={!dirty}
              >
                更新密码
              </Button>
            </div>
          </div>
        </form>
      </Surface>

      <ConfirmDialog
        open={confirming}
        title="确认修改密码？"
        description="修改后，其他会话可能按现有安全策略失效；当前会话保持登录。"
        confirmLabel="确认修改"
        cancelLabel="取消"
        loading={saving}
        tone="default"
        onConfirm={() => void performChange()}
        onClose={() => {
          if (!saving) setConfirming(false)
        }}
      />
    </div>
  )
}

function PreferencesSection() {
  const { preference, setTheme, previewTheme, clearPreview } = useTheme()
  const { toast } = useToast()
  const [draft, setDraft] = useState<ThemePreference>(preference)
  const dirty = draft !== preference
  const formRef = useRef<HTMLFormElement>(null)

  function discard() {
    setDraft(preference)
    clearPreview()
  }

  useStudioDraft(dirty, discard)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== 's'
      ) {
        return
      }
      event.preventDefault()
      if (dirty) formRef.current?.requestSubmit()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [dirty])

  useEffect(() => () => clearPreview(), [clearPreview])

  function preview(next: ThemePreference) {
    setDraft(next)
    previewTheme(next)
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dirty) return
    setTheme(draft)
    toast({
      tone: 'success',
      title: '界面偏好已保存',
      description: draft === 'system' ? '已跟随系统外观。' : undefined,
    })
  }

  const options: Array<{ value: ThemePreference; label: string }> = [
    { value: 'dark', label: '深色' },
    { value: 'light', label: '浅色' },
    { value: 'system', label: '跟随系统' },
  ]

  return (
    <form ref={formRef} className={styles.stack} onSubmit={save}>
      <Surface className={styles.panel}>
        <div className={styles.panelHead}>
          <h2>主题</h2>
          <span className={styles.symbol} data-tone="intelligence">
            <Palette size={18} aria-hidden="true" />
          </span>
        </div>
        <div className={styles.panelBody}>
          <div className={styles.themeGrid}>
            {options.map((option) => {
              const selected = draft === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  className={styles.themeChoice}
                  aria-pressed={selected}
                  onClick={() => preview(option.value)}
                >
                  <span
                    className={styles.themeThumb}
                    data-theme-preview={option.value}
                    aria-hidden="true"
                  >
                    <span className={styles.themeNav} />
                    <span className={styles.themeMain}>
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                  </span>
                  <span className={styles.themeLabel}>
                    {option.label}
                    {selected ? <Check size={14} aria-hidden="true" /> : null}
                  </span>
                </button>
              )
            })}
          </div>
          <p className={styles.muted}>主题偏好保存在当前浏览器。</p>
        </div>
        <div className={styles.formFoot}>
          {dirty ? (
            <span className={styles.dirty}>
              <AlertCircle size={14} aria-hidden="true" />
              未保存修改
            </span>
          ) : (
            <span />
          )}
          <div className={styles.actions}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={discard}
              disabled={!dirty}
            >
              重置
            </Button>
            <Button type="submit" size="sm" disabled={!dirty}>
              保存修改
            </Button>
          </div>
        </div>
      </Surface>
    </form>
  )
}

function SessionsSection() {
  const { toast } = useToast()
  const sessions = useApiResource('account-sessions', listSessions)
  const logins = useApiResource('account-logins', listMyLogins)
  const [revoke, setRevoke] = useState<SessionDetails | 'all' | null>(null)
  const [loading, setLoading] = useState(false)
  const rows = sessions.data ?? []
  const hasOther = rows.some((session) => !session.current)

  async function confirmRevoke() {
    if (!revoke) return
    setLoading(true)
    try {
      if (revoke === 'all') await revokeOtherSessions()
      else await revokeSession(revoke.id)
      setRevoke(null)
      sessions.reload()
      toast({ tone: 'success', title: '会话已撤销' })
    } catch (caught) {
      toast({
        tone: 'danger',
        title: '撤销失败',
        description: isApiError(caught) ? caught.message : '请稍后重试。',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.stack}>
      <Surface className={styles.panel}>
        <div className={styles.panelHead}>
          <div>
            <h2>登录会话</h2>
            <span className={styles.panelMeta}>{rows.length} 个会话</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={LogOut}
            onClick={() => setRevoke('all')}
            disabled={!hasOther || sessions.status !== 'success'}
          >
            退出其他会话
          </Button>
        </div>
        <div className={styles.panelBody}>
          {sessions.status === 'loading' ? (
            <Skeleton lines={4} />
          ) : sessions.status === 'error' ? (
            <ErrorState
              title="会话加载失败"
              description={sessions.error.message}
              onRetry={sessions.reload}
            />
          ) : rows.length === 0 ? (
            <EmptyState
              size="compact"
              icon={Laptop}
              title="暂无会话记录"
              description="当前没有可展示的活动会话。"
            />
          ) : (
            <div className={styles.sessionList}>
              {rows.map((session) => (
                <div className={styles.sessionRow} key={session.id}>
                  <span
                    className={styles.symbol}
                    data-tone={session.current ? 'success' : 'information'}
                  >
                    <Monitor size={17} aria-hidden="true" />
                  </span>
                  <div className={styles.sessionCopy}>
                    <strong>{session.current ? '当前会话' : '其他会话'}</strong>
                    <span className={styles.sessionMeta}>
                      {session.id.slice(0, 8)} ·{' '}
                      {formatDate(session.created_at)} 创建 ·{' '}
                      {formatDate(session.expires_at)} 过期
                    </span>
                  </div>
                  {session.current ? (
                    <StatusBadge tone="success">当前设备</StatusBadge>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setRevoke(session)}
                    >
                      退出
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Surface>

      <Surface className={styles.panel}>
        <div className={styles.panelHead}>
          <div>
            <h2>登录记录</h2>
            <span className={styles.panelMeta}>当前账号最近结果</span>
          </div>
        </div>
        <div className={styles.panelBody}>
          {logins.status === 'loading' ? (
            <Skeleton lines={3} />
          ) : logins.status === 'error' ? (
            <ErrorState
              title="登录记录加载失败"
              description={logins.error.message}
              onRetry={logins.reload}
            />
          ) : (logins.data ?? []).length === 0 ? (
            <EmptyState
              size="compact"
              icon={Laptop}
              title="暂无登录记录"
              description="尚无记录可展示。"
            />
          ) : (
            <ul className={styles.loginList}>
              {(logins.data ?? []).slice(0, 10).map((item, index) => (
                <li key={`${item.occurred_at}-${index}`}>
                  <span>{formatDate(item.occurred_at)}</span>
                  <StatusBadge tone={item.success ? 'success' : 'failure'}>
                    {item.success ? '成功' : '失败'}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Surface>

      <ConfirmDialog
        open={Boolean(revoke)}
        title="撤销登录会话"
        description={
          revoke === 'all'
            ? '将撤销除当前会话外的所有活动会话；当前设备保持登录。'
            : `将撤销会话 ${typeof revoke === 'object' && revoke ? revoke.id.slice(0, 8) : ''}。`
        }
        confirmLabel="撤销"
        loading={loading}
        onClose={() => {
          if (!loading) setRevoke(null)
        }}
        onConfirm={() => void confirmRevoke()}
      />
    </div>
  )
}

const PERMISSION_MODULES = [
  { prefix: 'user:', label: '用户', tone: 'information' },
  { prefix: 'role:', label: '角色', tone: 'intelligence' },
  { prefix: 'permission:', label: '权限', tone: 'intelligence' },
  { prefix: 'system:', label: '系统设置', tone: 'success' },
  { prefix: 'audit:', label: '审计', tone: 'warning' },
  { prefix: 'task:', label: '任务', tone: 'success' },
  { prefix: 'project:', label: '项目', tone: 'information' },
  { prefix: 'frontend_asset:', label: '前端资产', tone: 'neutral' },
] as const

function permissionModule(permission: string) {
  return (
    PERMISSION_MODULES.find((item) => permission.startsWith(item.prefix)) ?? {
      prefix: 'other:',
      label: '其他',
      tone: 'neutral' as const,
    }
  )
}

function AccessSection() {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null

  const groups = useMemo(() => {
    const permissions = user?.permissions ?? []
    const map = new Map<
      string,
      {
        label: string
        tone: string
        permissions: string[]
      }
    >()
    for (const permission of permissions) {
      const module = permissionModule(permission)
      const existing = map.get(module.label)
      if (existing) existing.permissions.push(permission)
      else
        map.set(module.label, {
          label: module.label,
          tone: module.tone,
          permissions: [permission],
        })
    }
    return [...map.values()]
  }, [user?.permissions])

  if (!user) {
    return (
      <EmptyState
        size="compact"
        icon={ShieldX}
        title="无法读取权限"
        description="请重新登录。"
      />
    )
  }

  const total = user.permissions.length
  const roleLabel = user.is_admin ? '超级管理员' : '成员'

  return (
    <div className={styles.stack}>
      <Surface className={styles.panel}>
        <div className={styles.panelHead}>
          <div>
            <h2>我的角色</h2>
            <span className={styles.panelMeta}>只读</span>
          </div>
        </div>
        <div className={styles.panelBody}>
          <div className={styles.roleRow}>
            <span className={styles.symbol} data-tone="intelligence">
              <Shield size={18} aria-hidden="true" />
            </span>
            <div>
              <strong>{roleLabel}</strong>
              <span className={styles.muted}>
                {user.is_admin ? '平台内置角色' : '当前账号角色'}
              </span>
            </div>
          </div>
        </div>
      </Surface>

      <Surface className={styles.panel}>
        <div className={styles.panelHead}>
          <div>
            <h2>有效权限</h2>
            <span className={styles.panelMeta}>{total} 项 · 只读</span>
          </div>
          <strong className={styles.permissionTotal}>{total}</strong>
        </div>
        <div className={styles.panelBody}>
          {total === 0 ? (
            <EmptyState
              size="compact"
              icon={ShieldX}
              title="没有已授权权限"
              description="请联系管理员分配角色。"
            />
          ) : (
            <>
              <div
                className={styles.permissionBar}
                role="img"
                aria-label={groups
                  .map(
                    (group) => `${group.label} ${group.permissions.length} 项`,
                  )
                  .join('、')}
              >
                {groups.map((group) => (
                  <span
                    key={group.label}
                    data-tone={group.tone}
                    style={{
                      flexGrow: group.permissions.length,
                    }}
                  />
                ))}
              </div>
              <div className={styles.moduleList}>
                {groups.map((group) => (
                  <details key={group.label} className={styles.module}>
                    <summary className={styles.moduleSummary}>
                      <span className={styles.moduleName}>
                        <span
                          className={styles.dot}
                          data-tone={group.tone}
                          aria-hidden="true"
                        />
                        {group.label}
                      </span>
                      <span className={styles.moduleCount}>
                        {group.permissions.length} 项
                      </span>
                    </summary>
                    <div className={styles.permissionRows}>
                      {group.permissions.map((permission) => (
                        <div key={permission} className={styles.permissionRow}>
                          <code>{permission}</code>
                        </div>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            </>
          )}
        </div>
      </Surface>

      <Alert
        tone="info"
        title="只读视图"
        description="角色和权限由管理员维护；本页不提供授权、改角色或修改其他账号的入口。"
      />
    </div>
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
