import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { Alert, Button, FormField, Input, PasswordInput } from '@/design-system'
import { AuthLayout } from '@/layouts/auth-layout/auth-layout'
import { recoverAccount } from '@/modules/users/api'
import { isApiError } from '@/shared/api/errors'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import styles from './account-recovery-page.module.css'

type FieldErrors = {
  username?: string
  code?: string
  password?: string
  confirm?: string
}

export function AccountRecoveryPage() {
  useDocumentTitle('设置账号密码 · VERIX')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [username, setUsername] = useState(searchParams.get('username') ?? '')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next: FieldErrors = {}
    if (!username.trim()) next.username = '请输入账号。'
    if (!/^[a-f0-9]{64}$/i.test(code.trim())) {
      next.code = '请输入 64 位一次性设置凭据。'
    }
    if (password.length < 15) next.password = '密码至少 15 位。'
    if (password !== confirm) next.confirm = '两次输入的密码不一致。'
    setErrors(next)
    setError(null)
    if (Object.keys(next).length > 0) return

    setSubmitting(true)
    try {
      await recoverAccount({
        username: username.trim(),
        code: code.trim().toLowerCase(),
        newPassword: password,
      })
      setSuccess(true)
      setCode('')
      setPassword('')
      setConfirm('')
    } catch (caught) {
      setError(
        isApiError(caught)
          ? caught.message
          : '设置失败，请检查凭据是否有效或已过期。',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <header className={styles.header}>
        <h1>设置账号密码</h1>
        <p>使用管理员提供的一次性设置凭据完成首次激活或密码重置。</p>
      </header>

      {success ? (
        <div className={styles.success}>
          <Alert
            tone="success"
            title="密码已设置"
            description="现在可以使用账号和新密码登录 VERIX。"
          />
          <Button size="xl" fullWidth onClick={() => navigate('/login')}>
            前往登录
          </Button>
        </div>
      ) : (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          {error ? (
            <Alert tone="danger" title="设置失败" description={error} />
          ) : null}

          <FormField
            id="recover-username"
            label="账号"
            error={errors.username}
            required
          >
            <Input
              name="username"
              size="xl"
              autoComplete="username"
              autoFocus
              maxLength={128}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              disabled={submitting}
            />
          </FormField>

          <FormField
            id="recover-code"
            label="一次性设置凭据"
            error={errors.code}
            hint="64 位十六进制字符，由管理员通过安全渠道提供。"
            required
          >
            <Input
              name="code"
              size="xl"
              autoComplete="one-time-code"
              spellCheck={false}
              maxLength={64}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              disabled={submitting}
            />
          </FormField>

          <FormField
            id="recover-password"
            label="新密码"
            error={errors.password}
            required
          >
            <PasswordInput
              name="new-password"
              size="xl"
              autoComplete="new-password"
              minLength={15}
              maxLength={1024}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={submitting}
            />
          </FormField>

          <FormField
            id="recover-confirm"
            label="确认新密码"
            error={errors.confirm}
            required
          >
            <PasswordInput
              name="confirm-password"
              size="xl"
              autoComplete="new-password"
              minLength={15}
              maxLength={1024}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              disabled={submitting}
            />
          </FormField>

          <Button type="submit" size="xl" fullWidth loading={submitting}>
            {submitting ? '正在设置' : '设置密码'}
          </Button>
        </form>
      )}

      <p className={styles.note}>
        凭据有效期为 30 分钟，只能使用一次。请勿通过公开渠道传递。
      </p>
    </AuthLayout>
  )
}
