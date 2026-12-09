import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  UserRound,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'

import {
  BrandMark,
  Icon,
  Tooltip,
  useFocusTrap,
  useMenuKeyboard,
} from '@/design-system'
import { useAuth } from '@/modules/auth'
import { clearSharedProfile, getSharedProfile } from '@/modules/account/api'
import { useApiResource } from '@/shared/hooks/use-api-resource'

import type { NavigationGroup, NavigationItem } from './navigation'
import styles from './app-shell.module.css'

type SidebarProps = {
  groups: NavigationGroup[]
  collapsed: boolean
  mobileOpen: boolean
  onToggle: () => void
  onClose: () => void
}

export function Sidebar({
  groups,
  collapsed,
  mobileOpen,
  onToggle,
  onClose,
}: SidebarProps) {
  const panelRef = useRef<HTMLElement>(null)
  useFocusTrap(panelRef, mobileOpen)

  useEffect(() => {
    if (!mobileOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    panelRef.current?.querySelector<HTMLElement>('a[href]')?.focus()
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen, onClose])

  return (
    <aside
      ref={panelRef}
      className={styles.sidebar}
      data-collapsed={collapsed || undefined}
      data-mobile-open={mobileOpen || undefined}
      aria-label="主导航"
    >
      <div className={styles.sidebarBrand}>
        <BrandMark size="md" />
        <span className={styles.brandCopy}>
          <span className={styles.brandWordmark}>VERIX</span>
        </span>
        <button
          type="button"
          className={styles.mobileClose}
          onClick={onClose}
          aria-label="关闭侧边栏"
        >
          <Icon icon={X} size="sm" />
        </button>
      </div>

      <nav className={styles.nav} aria-label="工作区导航">
        {groups.map((group) => (
          <div className={styles.navGroup} key={group.id}>
            <p className={styles.navGroupLabel}>{group.label}</p>
            <ul className={styles.navList}>
              {group.items.map((item) => (
                <NavEntry
                  key={item.id}
                  item={item}
                  collapsed={collapsed}
                  onNavigate={onClose}
                />
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className={styles.sidebarFooter}>
        <Tooltip label={collapsed ? '展开侧边栏' : '折叠侧边栏'}>
          <button
            type="button"
            className={styles.collapseButton}
            onClick={onToggle}
            aria-label={collapsed ? '展开侧边栏' : '折叠侧边栏'}
            title={collapsed ? '展开侧边栏' : '折叠侧边栏'}
          >
            <Icon icon={collapsed ? ChevronRight : ChevronLeft} size="sm" />
          </button>
        </Tooltip>
      </div>
    </aside>
  )
}

function NavEntry({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavigationItem
  collapsed: boolean
  onNavigate: () => void
}) {
  return (
    <li>
      <NavLink
        to={item.to}
        end={item.to === '/app'}
        className={({ isActive }) =>
          [styles.navLink, isActive ? styles.navLinkActive : '']
            .filter(Boolean)
            .join(' ')
        }
        onClick={onNavigate}
        title={collapsed ? item.label : undefined}
        aria-label={item.label}
        data-tooltip={item.label}
      >
        {item.icon ? <Icon icon={item.icon} size="sm" /> : null}
        <span className={styles.navLabel}>{item.label}</span>
      </NavLink>
    </li>
  )
}

export function UserMenu() {
  const { state, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  useFocusTrap(menuRef, open)
  useMenuKeyboard(menuRef, open)
  const user = state.status === 'authenticated' ? state.user : null
  const profile = useApiResource(
    'user-menu-profile',
    () => getSharedProfile(user?.id ?? ''),
    Boolean(user),
  )
  const displayName =
    profile.status === 'success'
      ? profile.data.display_name || profile.data.username
      : user?.username
  const initial = (displayName || '?').slice(0, 1).toUpperCase()
  const profileReload = useRef(profile.reload)

  useEffect(() => {
    profileReload.current = profile.reload
  }, [profile])

  useEffect(() => {
    function onProfileUpdated() {
      clearSharedProfile()
      profileReload.current()
    }
    window.addEventListener('verix:profile-updated', onProfileUpdated)
    return () =>
      window.removeEventListener('verix:profile-updated', onProfileUpdated)
  }, [])

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    function onPointerDown(event: MouseEvent) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node) &&
        !triggerRef.current?.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    const firstItem =
      menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')
    firstItem?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [open])

  async function handleSignOut() {
    if (signingOut) return
    setSigningOut(true)
    try {
      await logout()
    } finally {
      clearSharedProfile()
      navigate('/login', { replace: true })
      setSigningOut(false)
    }
  }

  if (!user) return null

  return (
    <div className={styles.userMenu}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.userTrigger}
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="账号菜单"
      >
        <span className={styles.avatar} aria-hidden="true">
          {initial}
        </span>
        <span className={styles.userName}>{displayName || user.username}</span>
        <Icon icon={ChevronDown} size="sm" />
      </button>

      {open ? (
        <div
          className={styles.userDropdown}
          role="menu"
          aria-label="账号菜单"
          ref={menuRef}
        >
          <div className={styles.userSummary}>
            <strong>{displayName || user.username}</strong>
            <span>{user.is_admin ? '管理员' : '成员'}</span>
          </div>
          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            onClick={() => {
              setOpen(false)
              navigate('/app/account')
            }}
          >
            <Icon icon={UserRound} size="sm" />
            个人设置
          </button>
          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            onClick={() => void handleSignOut()}
            disabled={signingOut}
          >
            <Icon icon={LogOut} size="sm" />
            {signingOut ? '正在退出' : '退出登录'}
          </button>
        </div>
      ) : null}
    </div>
  )
}
