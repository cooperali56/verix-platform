import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { BrandMark, Button, Input, Link, ThemeToggle } from '@/design-system'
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
    <main className={styles.page}>
      <section className={styles.card}>
        <div className={styles.topBar}>
          <BrandMark />
          <ThemeToggle />
        </div>

        <header className={styles.heading}>
          <h1 className={styles.title}>设置账号密码</h1>
        </header>

        {success ? (
          <div className={styles.form}>
            <div className={styles.successBox} role="status">
              密码已设置，现在可以使用账号和新密码登录 VERIX。
            </div>
            <Button
              variant="vermilion"
              size="lg"
              fullWidth
              onClick={() => navigate('/login')}
            >
              前往登录
            </Button>
          </div>
        ) : (
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {error ? (
              <div className={styles.errorBox} role="alert">
                {error}
              </div>
            ) : null}

            <Input
              label="账号"
              name="username"
              autoComplete="username"
              autoFocus
              maxLength={128}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              disabled={submitting}
              error={errors.username}
            />

            <Input
              label="一次性恢复码"
              name="code"
              autoComplete="one-time-code"
              spellCheck={false}
              maxLength={64}
              placeholder="64 位十六进制字符"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              disabled={submitting}
              error={errors.code}
            />

            <Input
              label="新密码（至少 15 位）"
              name="new-password"
              type="password"
              passwordToggle
              autoComplete="new-password"
              minLength={15}
              maxLength={1024}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={submitting}
              error={errors.password}
            />

            <Input
              label="确认新密码"
              name="confirm-password"
              type="password"
              passwordToggle
              autoComplete="new-password"
              minLength={15}
              maxLength={1024}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              disabled={submitting}
              error={errors.confirm}
            />

            <Button
              type="submit"
              variant="vermilion"
              size="lg"
              fullWidth
              loading={submitting}
            >
              {submitting ? '正在设置' : '确认设置'}
            </Button>
          </form>
        )}

        <footer className={styles.footer}>
          <span>凭据有效 30 分钟，单次使用</span>
          <Link href="/login">返回登录</Link>
        </footer>
      </section>
    </main>
  )
}
