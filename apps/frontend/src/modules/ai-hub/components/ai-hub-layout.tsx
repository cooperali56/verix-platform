import {
  Boxes,
  Clock3,
  FlaskConical,
  GitBranch,
  Home,
  Layers,
  Link2,
  Menu,
  Plus,
  Server,
  SlidersHorizontal,
  Sparkles,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'

import { Button, Icon, useFocusTrap } from '@/design-system'

import styles from '../ai-hub.module.css'

type NavEntry = {
  id: string
  label: string
  to?: string
  icon: LucideIcon
  available?: boolean
  note?: string
}

type NavGroup = {
  id: string
  label: string
  entries: NavEntry[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'workspace',
    label: 'WORKSPACE',
    entries: [
      {
        id: 'overview',
        label: 'Overview',
        to: '/app/ai',
        icon: Home,
        available: true,
      },
      {
        id: 'workspaces',
        label: 'My Workspaces',
        to: '/app/ai/workspaces',
        icon: Layers,
        available: true,
      },
      {
        id: 'capabilities',
        label: 'Capabilities',
        icon: Sparkles,
        note: 'Page 03',
      },
    ],
  },
  {
    id: 'develop',
    label: 'DEVELOP',
    entries: [
      { id: 'assets', label: 'Assets', icon: Boxes, note: 'Page 05' },
      {
        id: 'playground',
        label: 'Playground',
        icon: SlidersHorizontal,
        note: 'Page 04',
      },
    ],
  },
  {
    id: 'operate',
    label: 'OPERATE',
    entries: [
      { id: 'runs', label: 'Runs', icon: Clock3, note: 'Page 07' },
      { id: 'quality', label: 'Quality', icon: FlaskConical, note: 'Page 08' },
      { id: 'resources', label: 'Resources', icon: Server, note: 'Page 06' },
      {
        id: 'scenes',
        label: 'Scene & Binding',
        icon: Link2,
        note: 'Page 09',
      },
    ],
  },
]

export function AiHubLayout() {
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const panelRef = useRef<HTMLElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  useFocusTrap(panelRef, mobileOpen)

  useEffect(() => {
    if (!mobileOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setMobileOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    panelRef.current
      ?.querySelector<HTMLElement>('a[href], button:not([disabled])')
      ?.focus()
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  function closeMobile() {
    setMobileOpen(false)
    triggerRef.current?.focus()
  }

  return (
    <div className={styles.hub}>
      <aside
        ref={panelRef}
        id="ai-hub-navigation"
        className={styles.hubNav}
        data-mobile-open={mobileOpen || undefined}
        aria-label="AI Hub 导航"
      >
        <div className={styles.hubBrand}>
          <span className={styles.hubMark} aria-hidden="true">
            <Icon icon={Sparkles} size="md" />
          </span>
          <span className={styles.hubBrandCopy}>
            <strong>AI Hub</strong>
            <span>INTELLIGENCE STUDIO</span>
          </span>
          <button
            type="button"
            className={styles.hubNavClose}
            onClick={closeMobile}
            aria-label="关闭 AI Hub 导航"
          >
            <Icon icon={X} size="sm" />
          </button>
        </div>

        <Button
          fullWidth
          leadingIcon={Plus}
          onClick={() => {
            setMobileOpen(false)
            navigate('/app/ai/workspaces/new')
          }}
        >
          新建 AI 构建
        </Button>
        <p className={styles.hubNavGate}>真实构建 · 人工确认发布</p>

        <nav className={styles.hubNavGroups} aria-label="AI Hub 分组导航">
          {NAV_GROUPS.map((group) => (
            <section key={group.id} className={styles.hubNavGroup}>
              <h2>{group.label}</h2>
              <ul>
                {group.entries.map((entry) =>
                  entry.available && entry.to ? (
                    <li key={entry.id}>
                      <NavLink
                        to={entry.to}
                        end={entry.to === '/app/ai'}
                        className={({ isActive }) =>
                          [
                            styles.hubNavItem,
                            isActive ? styles.hubNavItemActive : '',
                          ]
                            .filter(Boolean)
                            .join(' ')
                        }
                        onClick={() => setMobileOpen(false)}
                      >
                        <Icon icon={entry.icon} size="sm" />
                        <span>{entry.label}</span>
                      </NavLink>
                    </li>
                  ) : (
                    <li key={entry.id}>
                      <span
                        className={styles.hubNavItemDisabled}
                        title={`${entry.label} 目标页面尚未交付（${entry.note}）。`}
                      >
                        <Icon icon={entry.icon} size="sm" />
                        <span>{entry.label}</span>
                        <span className={styles.hubNavSoon}>{entry.note}</span>
                      </span>
                    </li>
                  ),
                )}
              </ul>
            </section>
          ))}
        </nav>

        <div className={styles.hubNavFoot}>
          <span>VERIX AI HUB / V3</span>
          <span>Build · Use · Improve</span>
        </div>
      </aside>

      {mobileOpen ? (
        <button
          type="button"
          className={styles.hubNavOverlay}
          onClick={closeMobile}
          aria-label="关闭 AI Hub 导航遮罩"
        />
      ) : null}

      <div className={styles.hubMain}>
        <div className={styles.hubMobileBar}>
          <button
            ref={triggerRef}
            type="button"
            className={styles.hubMobileTrigger}
            onClick={() => setMobileOpen(true)}
            aria-label="打开 AI Hub 导航"
            aria-controls="ai-hub-navigation"
            aria-expanded={mobileOpen}
          >
            <Icon icon={Menu} size="sm" />
            <span>AI Hub 导航</span>
          </button>
          <span className={styles.hubMobileCrumb}>
            <Icon icon={GitBranch} size="sm" />
            Overview
          </span>
        </div>
        <Outlet />
      </div>
    </div>
  )
}
