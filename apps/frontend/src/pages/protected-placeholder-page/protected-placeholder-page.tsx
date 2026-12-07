import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { Alert, Button, StatusBadge } from '@/design-system'
import { useAuth } from '@/modules/auth'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import styles from './protected-placeholder-page.module.css'

export function ProtectedPlaceholderPage() {
  useDocumentTitle('受保护入口 · VERIX')
  const { state, logout } = useAuth()
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const user = state.status === 'authenticated' ? state.user : null

  async function handleSignOut() {
    if (signingOut) return
    setSigningOut(true)
    setError(null)
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch {
      setError('退出登录请求失败，本地会话已清理。')
      navigate('/login', { replace: true })
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.panel} aria-labelledby="protected-title">
        <p className={styles.eyebrow}>PHASE 02 · 认证占位</p>
        <div className={styles.heading}>
          <h1 id="protected-title">受保护入口</h1>
          <StatusBadge tone="success">已登录</StatusBadge>
        </div>
        <p className={styles.description}>
          登录会话已建立，真实认证流程可用。正式首页将在 Phase 03
          实现，本页不含业务导航、统计或首页功能。
        </p>

        <dl className={styles.details}>
          <div>
            <dt>当前账号</dt>
            <dd>{user?.username ?? '未知'}</dd>
          </div>
          <div>
            <dt>权限数量</dt>
            <dd>{user?.permissions.length ?? 0}</dd>
          </div>
        </dl>

        {error ? (
          <Alert tone="danger" title="退出登录" description={error} />
        ) : null}

        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            size="xl"
            loading={signingOut}
            onClick={() => void handleSignOut()}
          >
            {signingOut ? '正在退出' : '退出登录'}
          </Button>
        </div>
      </section>
    </main>
  )
}
