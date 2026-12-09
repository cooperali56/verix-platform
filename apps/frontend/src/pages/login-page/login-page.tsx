import { Activity, ArrowRight, LockKeyhole, User } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'

import {
  Alert,
  BrandMark,
  Button,
  FormField,
  Icon,
  Input,
  PasswordInput,
  Spinner,
  ThemeToggle,
} from '@/design-system'
import { useAuth } from '@/modules/auth'
import { safeAuthRedirect } from '@/modules/auth/redirect'
import { isApiError } from '@/shared/api/errors'
import { usePlatformConfig } from '@/shared/config/platform-config'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import { HelpDialog } from './help-dialog'
import { ORBIT_PHASES, OrbitVisual } from './orbit-visual'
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
  const { platformName } = usePlatformConfig()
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
  const formErrorRef = useRef<HTMLDivElement>(null)
  const helpTriggerRef = useRef<HTMLButtonElement>(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<FormError | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [motionOff, setMotionOff] = useState(false)
  const [activePhase, setActivePhase] = useState(0)
  const [helpOpen, setHelpOpen] = useState(false)

  useEffect(() => {
    if (formError) formErrorRef.current?.focus()
  }, [formError])

  const closeHelp = useCallback(() => {
    setHelpOpen(false)
    helpTriggerRef.current?.focus()
  }, [])

  if (state.status === 'authenticated') {
    return <Navigate to={target} replace />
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
      setPassword('')
      navigate(target, { replace: true })
    } catch (error) {
      setFormError(loginError(error))
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  function clearFieldError(field: keyof FieldErrors) {
    setFormError(null)
    if (!errors[field]) return
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function handleCapsLock(event: KeyboardEvent<HTMLInputElement>) {
    const viaModifier =
      typeof event.getModifierState === 'function' &&
      event.getModifierState('CapsLock')
    // Some platforms do not surface Caps Lock through getModifierState on
    // synthetic events; an unshifted uppercase letter is a reliable fallback.
    const viaUppercase =
      event.key.length === 1 &&
      event.key >= 'A' &&
      event.key <= 'Z' &&
      !event.shiftKey
    setCapsLock(Boolean(viaModifier || viaUppercase))
  }

  return (
    <div className={styles.shell} data-motion={motionOff ? 'off' : 'on'}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <BrandMark size="lg" />
          <span className={styles.brandCopy}>
            <span className={styles.wordmark}>VERIX</span>
            <span className={styles.brandSub}>SOFTWARE QUALITY WORKSPACE</span>
          </span>
        </div>
        <div className={styles.tools}>
          <button
            type="button"
            className={styles.tool}
            aria-pressed={motionOff}
            aria-label={motionOff ? '恢复动效' : '减少动效'}
            title={motionOff ? '恢复动效' : '减少动效'}
            onClick={() => setMotionOff((current) => !current)}
          >
            <Icon icon={Activity} size="sm" />
            <span className={styles.toolLabel}>
              {motionOff ? '动效关' : '动效'}
            </span>
          </button>
          <ThemeToggle />
        </div>
      </header>

      <main className={styles.workspace}>
        <section className={styles.hero} aria-labelledby="orbit-hero-title">
          <div className={styles.heroHead}>
            <p className={styles.eyebrow}>VERIX / ORBIT EXPERIENCE</p>
            <h1 id="orbit-hero-title" className={styles.heroTitle}>
              <span>让每一次验证，</span>
              <span>
                更接近<em>确定性。</em>
              </span>
            </h1>
            <p className={styles.heroCopy}>
              从理解、设计到执行与洞察，让软件质量工作更有秩序。
            </p>
          </div>

          <div className={styles.visual}>
            <OrbitVisual
              activePhase={activePhase}
              motion={motionOff ? 'off' : 'on'}
            />
          </div>

          <div className={styles.phaseArea}>
            <div
              className={styles.phaseStrip}
              role="group"
              aria-label="验证流程概念"
            >
              {ORBIT_PHASES.map((phase, index) => (
                <button
                  key={phase.id}
                  type="button"
                  className={styles.phase}
                  aria-pressed={activePhase === index}
                  onClick={() => setActivePhase(index)}
                >
                  <span className={styles.phaseIndex}>{phase.index}</span>
                  <strong>{phase.label}</strong>
                </button>
              ))}
            </div>
            <p className={styles.stage} aria-live="polite">
              {ORBIT_PHASES[activePhase]?.description}
            </p>
          </div>
        </section>

        <section className={styles.auth} aria-label="登录表单">
          <div className={styles.authTop}>
            <span className={styles.authMeta}>
              <span className={styles.statusDot} aria-hidden="true" />
              WORKSPACE ACCESS
            </span>
            <span className={styles.authMeta}>01 / SIGN IN</span>
          </div>

          <div className={styles.authInner}>
            {state.status === 'unknown' ? (
              <div className={styles.restoring} role="status">
                <Spinner size="md" />
                <p>正在恢复登录状态</p>
              </div>
            ) : (
              <>
                <p className={styles.identity}>IDENTITY / 访问身份</p>
                <h2 className={styles.title}>欢迎回来。</h2>
                <p className={styles.sub}>
                  使用你的 {platformName} 账户登录工作空间。
                </p>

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
                    <div
                      ref={formErrorRef}
                      className={styles.errorFocus}
                      tabIndex={-1}
                    >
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
                    </div>
                  ) : null}
                </div>

                <form
                  className={styles.form}
                  onSubmit={handleSubmit}
                  noValidate
                  aria-busy={submitting || undefined}
                >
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
                      leadingIcon={User}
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
                    extra={
                      capsLock ? (
                        <p className={styles.caps} role="status">
                          Caps Lock 已开启
                        </p>
                      ) : undefined
                    }
                  >
                    <PasswordInput
                      ref={passwordRef}
                      name="password"
                      size="xl"
                      leadingIcon={LockKeyhole}
                      autoComplete="current-password"
                      required
                      maxLength={1024}
                      placeholder="请输入密码"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value)
                        clearFieldError('password')
                      }}
                      onKeyDown={handleCapsLock}
                      onKeyUp={handleCapsLock}
                      onBlur={() => setCapsLock(false)}
                      disabled={submitting}
                    />
                  </FormField>

                  <Button
                    type="submit"
                    size="xl"
                    fullWidth
                    loading={submitting}
                    trailingIcon={submitting ? undefined : ArrowRight}
                    className={styles.submit}
                  >
                    {submitting ? '正在验证' : '登录工作空间'}
                  </Button>
                </form>

                <div className={styles.help}>
                  <span>访问权限由平台管理员管理</span>
                  <button
                    ref={helpTriggerRef}
                    type="button"
                    className={styles.helpLink}
                    onClick={() => setHelpOpen(true)}
                  >
                    登录遇到问题？
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <span className={styles.footerMeta}>
          VERIX / ORBIT EXPERIENCE SYSTEM
        </span>
        <span className={styles.footerText}>
          软件质量工作空间 · 访问受平台安全策略保护
        </span>
      </footer>

      <HelpDialog open={helpOpen} onClose={closeHelp} />
    </div>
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
