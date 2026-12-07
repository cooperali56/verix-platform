import { useRef, useState, type FormEvent } from 'react'
import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'

import {
  Alert,
  Button,
  FormField,
  Input,
  PasswordInput,
  Spinner,
} from '@/design-system'
import { AuthLayout } from '@/layouts/auth-layout/auth-layout'
import { useAuth } from '@/modules/auth'
import { safeAuthRedirect } from '@/modules/auth/redirect'
import { isApiError } from '@/shared/api/errors'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import styles from './login-page.module.css'

type LoginLocationState = {
  from?: unknown
  expired?: unknown
}

type FieldErrors = {
  username?: string
  password?: string
}

type FormError = {
  message: string
  requestId?: string
}

export function LoginPage() {
  useDocumentTitle('登录 VERIX')
  const { state, login, retry } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const locationState = location.state as LoginLocationState | null
  const target = safeAuthRedirect(
    locationState?.from ?? searchParams.get('next'),
  )
  const expired = Boolean(locationState?.expired)

  const usernameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const submittingRef = useRef(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<FormError | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (state.status === 'authenticated') {
    return <Navigate to={target} replace />
  }

  if (state.status === 'unknown') {
    return (
      <AuthLayout>
        <div className={styles.loading}>
          <Spinner size="md" label="正在恢复登录状态" showLabel />
        </div>
      </AuthLayout>
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current) return

    const nextErrors: FieldErrors = {}
    const account = username.trim()
    if (!account) nextErrors.username = '请输入账号。'
    if (!password) nextErrors.password = '请输入密码。'
    setErrors(nextErrors)
    setFormError(null)

    if (nextErrors.username || nextErrors.password) {
      ;(nextErrors.username ? usernameRef : passwordRef).current?.focus()
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    try {
      await login({ username: account, password })
      navigate(target, { replace: true })
    } catch (error) {
      setFormError(loginError(error))
      usernameRef.current?.focus()
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  function clearFieldError(field: keyof FieldErrors) {
    if (!errors[field]) return
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  return (
    <AuthLayout>
      <header className={styles.header}>
        <h1>登录 VERIX</h1>
        <p>欢迎回来，请登录你的工作空间。</p>
      </header>

      <div className={styles.alerts}>
        {expired ? (
          <Alert
            tone="info"
            title="登录状态已失效"
            description="请重新登录以继续。"
          />
        ) : null}
        {state.status === 'error' ? (
          <Alert
            tone="warning"
            title="无法确认登录状态"
            description="仍可尝试登录；如果持续失败，请检查后端服务。"
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void retry()}
              >
                重新检测
              </Button>
            }
          />
        ) : null}
        {formError ? (
          <Alert
            tone="danger"
            title="登录失败"
            description={
              <>
                {formError.message}
                {formError.requestId ? (
                  <span className={styles.requestId}>
                    请求编号：{formError.requestId}
                  </span>
                ) : null}
              </>
            }
          />
        ) : null}
      </div>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <FormField
          id="login-username"
          label="账号"
          error={errors.username}
          required
        >
          <Input
            ref={usernameRef}
            name="username"
            size="xl"
            autoComplete="username"
            autoFocus
            required
            maxLength={128}
            spellCheck={false}
            placeholder="请输入账号"
            value={username}
            onChange={(event) => {
              setUsername(event.target.value)
              clearFieldError('username')
            }}
            disabled={submitting}
          />
        </FormField>

        <FormField
          id="login-password"
          label="密码"
          error={errors.password}
          required
        >
          <PasswordInput
            ref={passwordRef}
            name="password"
            size="xl"
            autoComplete="current-password"
            required
            maxLength={1024}
            placeholder="请输入密码"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value)
              clearFieldError('password')
            }}
            disabled={submitting}
          />
        </FormField>

        <Button
          type="submit"
          size="xl"
          fullWidth
          loading={submitting}
          className={styles.submit}
        >
          {submitting ? '正在登录' : '登录'}
        </Button>
      </form>

      <p className={styles.note}>请使用已有 VERIX 账号登录。</p>
    </AuthLayout>
  )
}

function loginError(error: unknown): FormError {
  if (!isApiError(error)) {
    return { message: '登录失败，请稍后重试。' }
  }
  if (error.status === 401) {
    return { message: '账号或密码不正确。', requestId: error.requestId }
  }
  if (error.status === 429) {
    return { message: '尝试次数过多，请稍后再试。', requestId: error.requestId }
  }
  if (error.status === 403) {
    return {
      message: '当前环境不允许登录，请检查访问来源。',
      requestId: error.requestId,
    }
  }
  if (error.status === 503) {
    return {
      message: '登录服务暂时不可用，请稍后重试。',
      requestId: error.requestId,
    }
  }
  if (error.status !== undefined && error.status >= 500) {
    return {
      message: '服务器暂时不可用，请稍后重试。',
      requestId: error.requestId,
    }
  }
  if (error.code === 'network') {
    return { message: '网络连接失败，请检查网络后重试。' }
  }
  if (error.code === 'timeout') {
    return { message: '请求超时，请稍后重试。' }
  }
  return { message: '登录失败，请稍后重试。', requestId: error.requestId }
}
