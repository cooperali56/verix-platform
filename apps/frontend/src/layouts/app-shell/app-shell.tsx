import { useEffect, useState, type ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

import { useAuth } from '@/modules/auth'
import { useOnlineStatus } from '@/shared/lib/use-online-status'

import { buildNavigation, findNavigationLocation } from './navigation'
import { recordRecentVisit } from './recent-visits'
import { Sidebar } from './sidebar'
import { TopBar } from './topbar'
import styles from './app-shell.module.css'

export const SIDEBAR_STORAGE_KEY = 'verix-sidebar-collapsed'

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function persistCollapsed(collapsed: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0')
  } catch {
    /* Layout preference is best-effort. */
  }
}

export type AppShellProps = {
  contextPanel?: ReactNode
}

export function AppShell({ contextPanel }: AppShellProps) {
  const { state } = useAuth()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)
  const user = state.status === 'authenticated' ? state.user : null
  const groups = buildNavigation(user, { dev: import.meta.env.DEV })
  const current = findNavigationLocation(location.pathname, user)
  const online = useOnlineStatus()

  const currentId = current?.page?.id ?? current?.module.id
  const currentLabel = current?.page?.label ?? current?.module.label
  const currentTo = current?.page?.to ?? current?.module.to

  useEffect(() => {
    if (!currentId || !currentLabel || !currentTo) return
    recordRecentVisit(user?.id, {
      id: currentId,
      label: currentLabel,
      to: currentTo,
    })
  }, [currentId, currentLabel, currentTo, user?.id])

  function toggleCollapsed() {
    setCollapsed((current) => {
      persistCollapsed(!current)
      return !current
    })
  }

  return (
    <div className={styles.shell} data-collapsed={collapsed || undefined}>
      <a className={styles.skipLink} href="#main">
        跳到主要内容
      </a>

      <Sidebar
        groups={groups}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggle={toggleCollapsed}
        onClose={() => setMobileOpen(false)}
      />

      {mobileOpen ? (
        <button
          type="button"
          className={styles.navigationOverlay}
          aria-label="关闭导航遮罩"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <div className={styles.main}>
        {!online ? (
          <div className={styles.offlineBanner} role="status">
            网络已断开。恢复连接后继续操作；当前页面不会自动丢失未保存内容。
          </div>
        ) : null}
        <TopBar
          location={current}
          onOpenNavigation={() => setMobileOpen(true)}
        />
        <div
          className={styles.workspace}
          data-context={contextPanel ? true : undefined}
        >
          <main id="main" className={styles.content}>
            <Outlet />
          </main>
          {contextPanel ? (
            <aside className={styles.contextPanel} aria-label="上下文面板">
              {contextPanel}
            </aside>
          ) : null}
        </div>
      </div>
    </div>
  )
}
