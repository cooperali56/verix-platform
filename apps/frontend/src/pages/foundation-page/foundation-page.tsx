import { ArrowRight, Monitor, Moon, ShieldCheck } from 'lucide-react'

import {
  Alert,
  Button,
  Link,
  Spinner,
  StatusBadge,
  ThemeToggle,
  useTheme,
} from '@/design-system'
import { useAuth } from '@/modules/auth'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import styles from './foundation-page.module.css'

export function FoundationPage() {
  useDocumentTitle('VERIX · 前端基座')
  const { theme } = useTheme()
  const { state, retry } = useAuth()

  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main">
        跳到主要内容
      </a>
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">
            V
          </span>
          <span className={styles.brandCopy}>
            <strong>VERIX</strong>
            <span>Frontend 2.0 · Phase 01</span>
          </span>
        </div>
        <div className={styles.headerActions}>
          <ThemeToggle />
          {import.meta.env.DEV ? (
            <Link href="/design" variant="standalone">
              设计系统预览
              <ArrowRight aria-hidden="true" size={14} />
            </Link>
          ) : null}
        </div>
      </header>

      <main id="main" className={styles.main}>
        <p className={styles.eyebrow}>FOUNDATION</p>
        <h1 className={styles.title}>前端工程基座已就绪</h1>
        <p className={styles.lede}>
          本阶段提供统一主题、基础组件、API
          客户端、认证状态和工程门禁。登录页与首页将在后续阶段实现。
        </p>

        <section className={styles.grid} aria-label="基座状态">
          <article className={styles.panel}>
            <div className={styles.panelHeading}>
              <Monitor aria-hidden="true" size={18} />
              <h2>主题</h2>
            </div>
            <StatusBadge tone="success">
              {theme === 'dark' ? '深色主题' : '浅色主题'}已应用
            </StatusBadge>
            <p className={styles.muted}>
              默认深色，切换结果写入本地偏好；页面加载前已恢复主题，避免闪烁。
            </p>
            <ThemeToggle />
          </article>

          <article className={styles.panel}>
            <div className={styles.panelHeading}>
              <ShieldCheck aria-hidden="true" size={18} />
              <h2>会话</h2>
            </div>
            <SessionSummary state={state} onRetry={() => void retry()} />
          </article>

          <article className={styles.panel}>
            <div className={styles.panelHeading}>
              <Moon aria-hidden="true" size={18} />
              <h2>设计系统</h2>
            </div>
            <StatusBadge tone="running">开发专用</StatusBadge>
            <p className={styles.muted}>
              预览工作台展示 Token、组件状态和双主题，不作为生产业务入口。
            </p>
            {import.meta.env.DEV ? (
              <Link href="/design" variant="standalone">
                打开预览
              </Link>
            ) : (
              <p className={styles.muted}>仅开发环境可用。</p>
            )}
          </article>
        </section>

        {state.status === 'error' ? (
          <Alert
            tone="danger"
            title="会话检测失败"
            description="后端暂时不可达。基座页面仍可使用，登录相关能力将在恢复后可用。"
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

        <footer className={styles.footer}>
          <span>Phase 01 · 前端设计系统与工程基座</span>
          <span>登录页和首页未在本阶段开发</span>
        </footer>
      </main>
    </div>
  )
}

function SessionSummary({
  state,
  onRetry,
}: {
  state: ReturnType<typeof useAuth>['state']
  onRetry: () => void
}) {
  if (state.status === 'unknown') {
    return (
      <div className={styles.sessionPending}>
        <Spinner size="sm" label="正在确认登录状态" showLabel />
      </div>
    )
  }

  if (state.status === 'anonymous') {
    return (
      <>
        <StatusBadge tone="neutral">未登录</StatusBadge>
        <p className={styles.muted}>
          会话探测已通过后端完成。登录页属于 Phase 02，本阶段不提供登录入口。
        </p>
      </>
    )
  }

  if (state.status === 'error') {
    return (
      <>
        <StatusBadge tone="failure">会话不可用</StatusBadge>
        <p className={styles.muted}>{state.message}</p>
        <Button variant="secondary" size="sm" onClick={onRetry}>
          重新检测
        </Button>
      </>
    )
  }

  return (
    <>
      <StatusBadge tone="success">已登录</StatusBadge>
      <p className={styles.muted}>当前账号：{state.user.username}</p>
    </>
  )
}
