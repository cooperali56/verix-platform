import { useEffect, useMemo, useState } from 'react'
import { LogOut, Menu, PanelLeft, Search, WifiOff } from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import {
  BrandMark,
  CommandPalette,
  Icon,
  ThemeToggle,
  type CommandPaletteItem,
} from '@/design-system'
import { getSharedProfile } from '@/modules/account/api'
import { useAuth } from '@/modules/auth'
import { usePlatformConfig } from '@/shared/config/platform-config'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { useOnlineStatus } from '@/shared/lib/use-online-status'
import { useShortcut } from '@/shared/lib/use-shortcut'

import styles from './app-shell.module.css'
import {
  buildNavigation,
  buildNavigationLeaves,
  findNavigationItem,
} from './navigation'
import { recordRecentVisit } from './recent-visits'

const SIDEBAR_STORAGE_KEY = 'verix-sidebar-collapsed'

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function initialsOf(name: string): string {
  const clean = name.trim()
  if (!clean) return 'VX'
  const parts = clean.split(/\s+/)
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase()
  }
  return clean.slice(0, 2).toUpperCase()
}

export function AppShell() {
  const { state, logout } = useAuth()
  const { platformName } = usePlatformConfig()
  const online = useOnlineStatus()
  const location = useLocation()
  const navigate = useNavigate()

  const user = state.status === 'authenticated' ? state.user : null
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)

  const profile = useApiResource(
    'shell-profile',
    () => getSharedProfile(user?.id ?? ''),
    Boolean(user),
  )

  const groups = useMemo(() => buildNavigation(user), [user])
  const leaves = useMemo(() => buildNavigationLeaves(user), [user])
  const currentNav = useMemo(
    () => findNavigationItem(location.pathname, groups),
    [groups, location.pathname],
  )

  const commandItems = useMemo<CommandPaletteItem[]>(
    () =>
      leaves.map((leaf) => ({
        id: leaf.id,
        label: leaf.label,
        group: leaf.moduleLabel,
        to: leaf.to,
        icon: leaf.icon,
      })),
    [leaves],
  )

  useEffect(() => {
    if (!user || !currentNav) return
    recordRecentVisit(user.id, {
      id: currentNav.item.id,
      label: currentNav.item.label,
      to: currentNav.item.to,
    })
  }, [currentNav, user])

  useShortcut('k', () => setCommandOpen((current) => !current))

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0')
      } catch {
        // Ignore storage restrictions.
      }
      return next
    })
  }

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  const displayName =
    profile.data?.display_name || profile.data?.username || user?.username || ''

  return (
    <div
      className={[styles.shell, collapsed ? styles.collapsed : '']
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className={[styles.sidebarSlot, mobileOpen ? styles.mobileOpen : '']
          .filter(Boolean)
          .join(' ')}
      >
        <aside className={styles.sidebar} aria-label="主导航">
          <div className={styles.sidebarHead}>
            <NavLink to="/app" className={styles.brandLink} end>
              <BrandMark showWordmark={!collapsed} label={platformName} />
            </NavLink>
            <button
              type="button"
              className={styles.iconBtn}
              onClick={toggleCollapsed}
              aria-label={collapsed ? '展开侧边栏' : '折叠侧边栏'}
              title={collapsed ? '展开侧边栏' : '折叠侧边栏'}
            >
              <Icon icon={PanelLeft} size="sm" />
            </button>
          </div>

          <nav className={styles.nav} aria-label="主菜单">
            {groups.map((group) => (
              <div key={group.id} className={styles.navGroup}>
                {!collapsed ? (
                  <div className={styles.navGroupLabel}>{group.label}</div>
                ) : null}
                {group.items.map((item) => (
                  <NavLink
                    key={item.id}
                    to={item.to}
                    end={item.to === '/app'}
                    title={collapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      [styles.navItem, isActive ? styles.navItemActive : '']
                        .filter(Boolean)
                        .join(' ')
                    }
                  >
                    {item.icon ? (
                      <Icon
                        icon={item.icon}
                        size="md"
                        className={styles.navIcon}
                      />
                    ) : null}
                    {!collapsed ? <span>{item.label}</span> : null}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>

          <div className={styles.sidebarFoot}>
            <div className={styles.userRow}>
              <NavLink
                to="/app/account"
                title={displayName ? `${displayName} · 个人设置` : '个人设置'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  [styles.userInfo, isActive ? styles.userInfoActive : '']
                    .filter(Boolean)
                    .join(' ')
                }
              >
                <span className={styles.avatar} aria-hidden="true">
                  {initialsOf(displayName)}
                </span>
                {!collapsed ? (
                  <span className={styles.userName}>{displayName}</span>
                ) : null}
              </NavLink>
              <div className={styles.footActions}>
                <ThemeToggle />
                <button
                  type="button"
                  className={styles.iconBtn}
                  onClick={() => void handleLogout()}
                  aria-label="退出登录"
                  title="退出登录"
                >
                  <Icon icon={LogOut} size="sm" />
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {mobileOpen ? (
        <div
          className={styles.mobileBackdrop}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <div className={styles.workspace}>
        <div className={styles.topbarWrap}>
          <header className={styles.topbar}>
            <div className={styles.topbarLeft}>
              <button
                type="button"
                className={styles.mobileBtn}
                onClick={() => setMobileOpen(true)}
                aria-label="打开导航菜单"
              >
                <Icon icon={Menu} size="sm" />
              </button>
              <nav className={styles.crumb} aria-label="当前位置">
                <span>{currentNav?.group.label ?? '工作空间'}</span>
                <span className={styles.crumbSep} aria-hidden="true">
                  /
                </span>
                {currentNav?.page ? (
                  <>
                    <span>{currentNav.item.label}</span>
                    <span className={styles.crumbSep} aria-hidden="true">
                      /
                    </span>
                    <strong>{currentNav.page.label}</strong>
                  </>
                ) : (
                  <strong>{currentNav?.item.label ?? '首页'}</strong>
                )}
              </nav>
            </div>

            <div className={styles.topbarRight}>
              {!online ? (
                <span className={styles.offlineBadge} role="status">
                  <Icon icon={WifiOff} size="xs" />
                  离线
                </span>
              ) : null}
              <button
                type="button"
                className={styles.cmdBtn}
                onClick={() => setCommandOpen(true)}
                aria-keyshortcuts="Control+K Meta+K"
              >
                <Icon icon={Search} size="xs" />
                <span className={styles.cmdLabel}>搜索或跳转</span>
                <kbd className={styles.kbd}>⌘K</kbd>
              </button>
            </div>
          </header>
        </div>

        <main className={styles.main}>
          <Outlet />
        </main>
      </div>

      <CommandPalette
        open={commandOpen}
        items={commandItems}
        onSelect={(item) => navigate(item.to)}
        onClose={() => setCommandOpen(false)}
      />
    </div>
  )
}
