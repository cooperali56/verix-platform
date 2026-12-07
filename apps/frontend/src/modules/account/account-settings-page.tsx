import {
  KeyRound,
  Laptop,
  LogOut,
  Palette,
  ShieldCheck,
  ShieldX,
  UserRound,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'

import {
  Alert,
  Avatar,
  Button,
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
} from '@/design-system'
import { useAuth } from '@/modules/auth'
import { isApiError } from '@/shared/api'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { useDocumentTitle } from '@/shared/lib/use-document-title'
import { useUnsavedChanges } from '@/shared/lib/use-unsaved-changes'

import {
  changePassword,
  getProfile,
  listMyLogins,
  listSessions,
  revokeOtherSessions,
  revokeSession,
  updateProfile,
  type LoginDetails,
  type SessionDetails,
} from './api'
import styles from './account-settings-page.module.css'

const SECTIONS = [
  { id: 'profile', label: '个人资料', icon: UserRound, tone: 'action' },
  { id: 'security', label: '账户安全', icon: KeyRound, tone: 'warning' },
  { id: 'preferences', label: '界面偏好', icon: Palette, tone: 'information' },
  { id: 'sessions', label: '登录会话', icon: Laptop, tone: 'success' },
  { id: 'access', label: '我的权限', icon: ShieldCheck, tone: 'intelligence' },
] as const

type Section = (typeof SECTIONS)[number]['id']

export function AccountSettingsPage() {
  useDocumentTitle('个人设置 · VERIX')
  const [params, setParams] = useSearchParams()
  const requested = params.get('section') as Section | null
  const section: Section = SECTIONS.some((item) => item.id === requested)
    ? requested!
    : 'profile'
  const current = SECTIONS.find((item) => item.id === section) ?? SECTIONS[0]

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div>
          <h1>个人设置</h1>
          <p>管理自己的账户资料、安全、会话与使用偏好。</p>
        </div>
        <StatusBadge tone="info" withDot={false}>
          仅当前账号
        </StatusBadge>
      </header>
      <div className={styles.layout}>
        <Surface
          variant="subtle"
          className={styles.index}
          role="navigation"
          aria-label="个人设置分类"
        >
          <div className={styles.indexTitle}>MY ACCOUNT</div>
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={[
                styles.indexItem,
                section === item.id ? styles.indexActive : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-current={section === item.id ? 'page' : undefined}
              onClick={() => setParams({ section: item.id })}
            >
              <span className={styles.indexIcon} data-tone={item.tone}>
                <item.icon size={15} />
              </span>
              {item.label}
            </button>
          ))}
        </Surface>
        <section
          className={styles.content}
          aria-labelledby="account-section-title"
        >
          <h2 id="account-section-title" className={styles.contentTitle}>
            {current.label}
          </h2>
          {section === 'profile' ? <ProfileSection /> : null}
          {section === 'security' ? <SecuritySection /> : null}
          {section === 'preferences' ? <PreferencesSection /> : null}
          {section === 'sessions' ? <SessionsSection /> : null}
          {section === 'access' ? <AccessSection /> : null}
        </section>
      </div>
    </div>
  )
}

function ProfileSection() {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const profile = useApiResource('account-profile', getProfile)

  if (profile.status === 'loading') return <Skeleton lines={6} />
  if (profile.status === 'error') {
    return (
      <ErrorState
        title="个人资料加载失败"
        description={profile.error.message}
        onRetry={profile.reload}
      />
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
      isAdmin={user.is_admin}
      onChanged={() => profile.reload()}
    />
  )
}

function ProfileForm({
  profile,
  isAdmin,
  onChanged,
}: {
  profile: { username: string; display_name: string | null }
  isAdmin: boolean
  onChanged: () => void
}) {
  const { toast } = useToast()
  const [displayName, setDisplayName] = useState(profile.display_name ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useUnsavedChanges(displayName !== (profile.display_name ?? ''))

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      const next = await updateProfile(displayName.trim() || null)
      window.dispatchEvent(
        new CustomEvent('verix:profile-updated', { detail: next }),
      )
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
      <Surface className={styles.profileCard}>
        <Avatar name={profile.display_name || profile.username} size="md" />
        <div>
          <strong>{profile.display_name || profile.username}</strong>
          <span className={styles.mono}>{profile.username}</span>
        </div>
        <StatusBadge
          tone={isAdmin ? 'intelligence' : 'neutral'}
          withDot={false}
        >
          {isAdmin ? '超级管理员' : '成员'}
        </StatusBadge>
      </Surface>
      <form className={styles.form} onSubmit={save}>
        <div className={styles.formGrid}>
          <FormField id="profile-username" label="登录名">
            <Input value={profile.username} readOnly disabled />
          </FormField>
          <FormField
            id="profile-display"
            label="显示名称"
            hint="保存后同步到右上角账号菜单。"
          >
            <Input
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={100}
              placeholder="未设置时显示登录名"
            />
          </FormField>
        </div>
        {error ? (
          <Alert tone="danger" title="保存失败" description={error} />
        ) : null}
        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setDisplayName(profile.display_name ?? '')}
            disabled={saving}
          >
            取消修改
          </Button>
          <Button type="submit" loading={saving}>
            保存资料
          </Button>
        </div>
      </form>
    </div>
  )
}

function SecuritySection() {
  const { toast } = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useUnsavedChanges(Boolean(currentPassword || newPassword || confirm))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    if (newPassword.length < 15) return setError('新密码至少 15 个字符。')
    if (newPassword !== confirm) return setError('两次输入的新密码不一致。')
    setSaving(true)
    setError(null)
    try {
      await changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirm('')
      toast({
        tone: 'success',
        title: '密码已更新',
        description: '其他会话已按既有安全策略处理。',
      })
    } catch (caught) {
      setError(
        isApiError(caught) && caught.status === 400
          ? '当前密码不正确，或新密码不符合要求。'
          : isApiError(caught)
            ? caught.message
            : '密码修改失败。',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={styles.stack}>
      <Surface className={styles.panel}>
        <div className={styles.panelHead}>
          <div>
            <h3>修改登录密码</h3>
            <p>需要验证当前密码；新密码至少 15 个字符。</p>
          </div>
          <span className={styles.toneIcon} data-tone="warning">
            <KeyRound size={18} />
          </span>
        </div>
        <form className={styles.form} onSubmit={submit}>
          <FormField id="current-password" label="当前密码" required>
            <PasswordInput
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
            />
          </FormField>
          <div className={styles.formGrid}>
            <FormField
              id="new-password"
              label="新密码"
              required
              hint="至少 15 个字符。"
            >
              <PasswordInput
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
              />
            </FormField>
            <FormField id="confirm-password" label="确认新密码" required>
              <PasswordInput
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                autoComplete="new-password"
              />
            </FormField>
          </div>
          {error ? (
            <Alert tone="danger" title="无法修改密码" description={error} />
          ) : null}
          <div className={styles.actions}>
            <Button type="submit" loading={saving}>
              更新密码
            </Button>
          </div>
        </form>
      </Surface>
      <Alert
        tone="info"
        title="受支持的安全能力"
        description="当前后端仅支持密码修改与会话撤销；多因素认证、恢复码等未接入，因此不展示。"
      />
    </div>
  )
}

function PreferencesSection() {
  const { theme, setTheme } = useTheme()
  return (
    <div className={styles.stack}>
      <Surface className={styles.panel}>
        <div className={styles.panelHead}>
          <div>
            <h3>主题</h3>
            <p>个人偏好保存在当前浏览器，与平台默认主题分离。</p>
          </div>
          <span className={styles.toneIcon} data-tone="information">
            <Palette size={18} />
          </span>
        </div>
        <div className={styles.themeOptions}>
          {(['dark', 'light'] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={[
                styles.themeOption,
                theme === value ? styles.themeActive : '',
              ]
                .filter(Boolean)
                .join(' ')}
              aria-pressed={theme === value}
              onClick={() => setTheme(value)}
            >
              <span className={styles.themeSwatch} data-theme={value} />
              <span>{value === 'dark' ? '深色' : '浅色'}</span>
            </button>
          ))}
        </div>
      </Surface>
      <Alert
        tone="info"
        title="仅展示已支持偏好"
        description="语言、时区和密度尚无个人级后端契约，本期不展示虚假选项。"
      />
    </div>
  )
}

function SessionsSection() {
  const { toast } = useToast()
  const sessions = useApiResource('account-sessions', listSessions)
  const logins = useApiResource('account-logins', listMyLogins)
  const [revoke, setRevoke] = useState<SessionDetails | 'all' | null>(null)
  const [loading, setLoading] = useState(false)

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
            <h3>活动会话</h3>
            <p>当前会话不可在此撤销；撤销其他会话后需重新登录。</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={LogOut}
            onClick={() => setRevoke('all')}
            disabled={sessions.status !== 'success'}
          >
            退出其他会话
          </Button>
        </div>
        {sessions.status === 'loading' ? (
          <Skeleton lines={4} />
        ) : sessions.status === 'error' ? (
          <ErrorState
            title="会话加载失败"
            description={sessions.error.message}
            onRetry={sessions.reload}
          />
        ) : (sessions.data ?? []).length === 0 ? (
          <EmptyState
            size="compact"
            icon={Laptop}
            title="没有活动会话"
            description="当前没有可用会话记录。"
          />
        ) : (
          <div className={styles.sessionList}>
            {(sessions.data ?? []).map((session) => (
              <div className={styles.sessionRow} key={session.id}>
                <div>
                  <strong>{session.current ? '当前会话' : '其他会话'}</strong>
                  <span className={styles.mono}>{session.id}</span>
                  <span>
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
                    退出会话
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Surface>
      <Surface className={styles.panel}>
        <div className={styles.panelHead}>
          <div>
            <h3>登录记录</h3>
            <p>仅显示当前账号最近的登录结果。</p>
          </div>
        </div>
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
            {(logins.data ?? [])
              .slice(0, 10)
              .map((item: LoginDetails, index) => (
                <li key={`${item.occurred_at}-${index}`}>
                  <span>{formatDate(item.occurred_at)}</span>
                  <StatusBadge tone={item.success ? 'success' : 'failure'}>
                    {item.success ? '成功' : '失败'}
                  </StatusBadge>
                </li>
              ))}
          </ul>
        )}
      </Surface>
      <ConfirmDialog
        open={Boolean(revoke)}
        title="撤销登录会话"
        description={
          revoke === 'all'
            ? '将撤销除当前会话外的所有活动会话。'
            : `将撤销会话 ${typeof revoke === 'object' && revoke ? revoke.id.slice(0, 8) : ''}。`
        }
        confirmLabel="撤销"
        loading={loading}
        onClose={() => {
          if (!loading) setRevoke(null)
        }}
        onConfirm={confirmRevoke}
      />
    </div>
  )
}

function AccessSection() {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  if (!user)
    return (
      <EmptyState
        size="compact"
        icon={ShieldX}
        title="无法读取权限"
        description="请重新登录。"
      />
    )
  return (
    <div className={styles.stack}>
      <Surface className={styles.panel}>
        <div className={styles.panelHead}>
          <div>
            <h3>有效权限</h3>
            <p>由服务端当前会话返回，只读；角色管理请前往用户与权限。</p>
          </div>
          <StatusBadge
            tone={user.is_admin ? 'intelligence' : 'info'}
            withDot={false}
          >
            {user.is_admin ? '超级管理员' : '成员'}
          </StatusBadge>
        </div>
        {user.permissions.length === 0 ? (
          <EmptyState
            size="compact"
            icon={ShieldX}
            title="没有已授权权限"
            description="请联系管理员分配角色。"
          />
        ) : (
          <div className={styles.permissionGrid}>
            {user.permissions.map((permission) => (
              <code key={permission}>{permission}</code>
            ))}
          </div>
        )}
      </Surface>
      <Alert
        tone="info"
        title="只读视图"
        description="个人设置不能修改角色、状态或其他用户；真实授权始终由服务端裁决。"
      />
    </div>
  )
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}
