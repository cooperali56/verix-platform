import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'

import { BrandMark, Button, Input, ThemeToggle } from '@/design-system'
import { safeAuthRedirect, useAuth } from '@/modules/auth'
import { isApiError } from '@/shared/api'
import { usePlatformConfig } from '@/shared/config/platform-config'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import styles from './login-page.module.css'

type LoginLocationState = {
  from?: string
  expired?: boolean
}

function mapLoginError(error: unknown): string {
  if (isApiError(error)) {
    const status = error.status ?? 0
    if (status === 401) return '用户名或密码错误'
    if (status === 429) return '尝试次数过多，请稍后再试'
    if (status >= 500) return '服务暂时不可用，请稍后重试'
    return error.message || '登录失败'
  }
  return '无法连接服务器，请检查网络'
}

export function LoginPage() {
  const { platformName } = usePlatformConfig()
  useDocumentTitle(`登录 · ${platformName}`)

  const { state, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const locationState = (location.state as LoginLocationState | null) ?? null
  const redirectTarget = safeAuthRedirect(locationState?.from)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [capsLock, setCapsLock] = useState(false)
  const userRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    userRef.current?.focus()
  }, [])

  if (state.status === 'authenticated') {
    return <Navigate to={redirectTarget} replace />
  }

  function handlePasswordKey(event: KeyboardEvent<HTMLInputElement>) {
    setCapsLock(event.getModifierState('CapsLock'))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    const trimmed = username.trim()
    if (!trimmed || !password) {
      setErrorMessage('请输入用户名和密码')
      return
    }

    setSubmitting(true)
    setErrorMessage(null)
    try {
      await login({ username: trimmed, password })
      navigate(redirectTarget, { replace: true })
    } catch (error: unknown) {
      setErrorMessage(mapLoginError(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={styles.page}>
      {/* LEFT: SWISS BAUHAUS × PRECISION INSTRUMENT POSTER */}
      <section className={styles.poster} aria-label="品牌视觉展示">
        <div className={styles.posterTop}>
          <BrandMark label={platformName} />
          <span className={styles.editionStamp} aria-hidden="true">
            V · 03
          </span>
        </div>

        <div className={styles.stage} aria-hidden="true">
          <svg
            className={styles.sculpture}
            viewBox="0 0 560 440"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Subtle architectural crosshairs & vernier ticks */}
            <line
              x1="40"
              y1="220"
              x2="520"
              y2="220"
              stroke="var(--vx-color-border-default)"
              strokeDasharray="4 6"
            />
            <line
              x1="280"
              y1="24"
              x2="280"
              y2="416"
              stroke="var(--vx-color-border-default)"
              strokeDasharray="4 6"
            />

            {/* Outer precision calibration ring */}
            <circle
              cx="280"
              cy="220"
              r="172"
              stroke="var(--vx-color-border-default)"
              strokeWidth="1.2"
            />
            <circle
              cx="280"
              cy="220"
              r="142"
              stroke="var(--vx-color-border-strong)"
              strokeWidth="1"
              strokeDasharray="2 8"
              className={styles.orbitSlow}
            />

            {/* Architectural Cobalt Pillar (Left-Center) */}
            <rect
              x="92"
              y="76"
              width="124"
              height="288"
              rx="62"
              fill="var(--vx-color-cobalt)"
            />
            {/* Ruler ticks engraved inside Cobalt Pillar */}
            <g stroke="var(--vx-color-text-inverse)" strokeOpacity="0.45">
              <line x1="116" y1="138" x2="150" y2="138" strokeWidth="1.5" />
              <line x1="116" y1="158" x2="136" y2="158" strokeWidth="1.5" />
              <line x1="116" y1="178" x2="150" y2="178" strokeWidth="1.5" />
              <line x1="116" y1="198" x2="136" y2="198" strokeWidth="1.5" />
              <line x1="116" y1="218" x2="158" y2="218" strokeWidth="1.8" />
              <line x1="116" y1="238" x2="136" y2="238" strokeWidth="1.5" />
              <line x1="116" y1="258" x2="150" y2="258" strokeWidth="1.5" />
            </g>

            {/* Matte Carbon Monolith Disc (Center Anchor) */}
            <circle cx="280" cy="220" r="106" fill="var(--vx-color-bg-ink)" />
            <circle
              cx="280"
              cy="220"
              r="78"
              stroke="var(--vx-color-text-inverse)"
              strokeOpacity="0.18"
              strokeWidth="1.2"
            />

            {/* Precision V-Emblem carved inside the Carbon Dial */}
            <path
              d="M248 196L280 254L312 196"
              stroke="var(--vx-color-text-inverse)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M266 196L280 222L294 196"
              stroke="var(--vx-color-accent-default)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Signal Vermilion Quarter-Arch (Top-Right Energy Focal) */}
            <path
              d="M342 84 H422 C456 84 484 112 484 146 V206 H342 V84 Z"
              fill="var(--vx-color-accent-default)"
            />
            <circle
              cx="444"
              cy="124"
              r="14"
              fill="var(--vx-color-bg-surface)"
            />

            {/* Viridian Precision Semi-Pill (Bottom-Right Balance) */}
            <rect
              x="342"
              y="236"
              width="142"
              height="108"
              rx="28"
              fill="var(--vx-color-viridian)"
            />
            {/* Geometric dot matrix inside Viridian block */}
            <g fill="var(--vx-color-text-inverse)" fillOpacity="0.82">
              <circle cx="378" cy="274" r="4.5" />
              <circle cx="400" cy="274" r="4.5" />
              <circle cx="422" cy="274" r="4.5" />
              <circle cx="444" cy="274" r="4.5" />
              <circle cx="378" cy="296" r="4.5" />
              <circle cx="400" cy="296" r="4.5" />
              <circle cx="422" cy="296" r="4.5" fillOpacity="0.35" />
              <circle cx="444" cy="296" r="4.5" fillOpacity="0.35" />
            </g>

            {/* Marigold Tactile Capsule (Bottom-Left Counterweight) */}
            <rect
              x="160"
              y="322"
              width="132"
              height="42"
              rx="21"
              fill="var(--vx-color-marigold-bar)"
            />
            <circle cx="184" cy="343" r="8" fill="var(--vx-color-bg-ink)" />

            {/* Berry Precision Pin (Top-Left Accent) */}
            <circle cx="246" cy="100" r="24" fill="var(--vx-color-berry)" />
            <circle cx="246" cy="100" r="6" fill="var(--vx-color-bg-surface)" />
          </svg>
        </div>

        <div className={styles.posterFoot}>
          <div className={styles.posterCopy}>
            <h1 className={styles.posterTitle}>
              AI 驱动
              <span className={styles.titleSep}>·</span>
              精密测试
            </h1>
            <p className={styles.posterTagline}>
              智能用例生成 · 自动化验证 · 质量门禁
            </p>
          </div>
          <div className={styles.pigmentBar} aria-hidden="true">
            <span className={styles.pVermilion} />
            <span className={styles.pCobalt} />
            <span className={styles.pViridian} />
            <span className={styles.pMarigold} />
            <span className={styles.pBerry} />
          </div>
        </div>
      </section>

      {/* RIGHT: SERENE PORCELAIN LOGIN PANEL */}
      <section className={styles.formPanel} aria-label="账号登录">
        <div className={styles.topTools}>
          <ThemeToggle />
        </div>

        <div className={styles.formWrap}>
          <div className={styles.mobileBrand}>
            <BrandMark label={platformName} />
          </div>

          <h2 className={styles.formTitle}>登录 {platformName}</h2>

          {locationState?.expired ? (
            <div className={styles.notice} role="status">
              会话已过期，请重新登录
            </div>
          ) : null}

          {errorMessage ? (
            <div className={styles.alert} role="alert">
              {errorMessage}
            </div>
          ) : null}

          <form className={styles.form} onSubmit={(e) => void handleSubmit(e)}>
            <Input
              ref={userRef}
              label="用户名"
              name="username"
              autoComplete="username"
              placeholder="输入账号名称"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              disabled={submitting}
            />

            <Input
              label="密码"
              name="password"
              type="password"
              passwordToggle
              autoComplete="current-password"
              placeholder="输入登录密码"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              onKeyUp={handlePasswordKey}
              disabled={submitting}
            />

            {capsLock ? (
              <div className={styles.capsHint} role="status">
                大写锁定已开启
              </div>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
            >
              登录
            </Button>
          </form>
        </div>
      </section>
    </div>
  )
}
