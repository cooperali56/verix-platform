import {
  Activity,
  Clock3,
  Info,
  ListChecks,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { CommandPalette } from '@/design-system'
import { useAuth } from '@/modules/auth'
import {
  buildModulePages,
  findNavigationLocation,
} from '@/layouts/app-shell/navigation'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import styles from './platform-settings.module.css'

const PAGE_META: Record<
  string,
  {
    icon: LucideIcon
    tone: 'success' | 'information' | 'warning' | 'intelligence'
  }
> = {
  health: { icon: Activity, tone: 'success' },
  general: { icon: SlidersHorizontal, tone: 'information' },
  security: { icon: ShieldCheck, tone: 'warning' },
  audit: { icon: ScrollText, tone: 'intelligence' },
  tasks: { icon: ListChecks, tone: 'information' },
  schedule: { icon: Clock3, tone: 'information' },
  about: { icon: Info, tone: 'success' },
}

export function SystemConsoleLayout() {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const pages = buildModulePages('platform', user, { dev: import.meta.env.DEV })
  const location = useLocation()
  const navigate = useNavigate()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const current = findNavigationLocation(location.pathname, user)
  useDocumentTitle(`${current?.page?.label ?? '系统设置'} · VERIX`)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== 'k'
      ) {
        return
      }
      event.preventDefault()
      setPaletteOpen(true)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <h1>系统设置</h1>
      </header>

      <div className={styles.layout}>
        <nav className={styles.tabs} aria-label="系统设置分类">
          {pages.map((page) => {
            const meta = PAGE_META[page.id] ?? {
              icon: Info,
              tone: 'information' as const,
            }
            const Icon = meta.icon
            return (
              <NavLink
                key={page.id}
                to={page.to}
                className={({ isActive }) =>
                  [styles.tab, isActive ? styles.tabActive : '']
                    .filter(Boolean)
                    .join(' ')
                }
              >
                <span className={styles.tabIcon} data-tone={meta.tone}>
                  <Icon size={17} aria-hidden="true" />
                </span>
                <span>{page.label}</span>
              </NavLink>
            )
          })}
        </nav>
        <div className={styles.content}>
          <Outlet />
        </div>
      </div>

      <CommandPalette
        open={paletteOpen}
        items={pages.map((page) => ({
          id: page.id,
          label: page.label,
          to: page.to,
          icon: PAGE_META[page.id]?.icon,
          keywords: ['系统设置', page.label],
        }))}
        kicker=""
        placeholder="搜索系统设置…"
        onSelect={(item) => navigate(item.to)}
        onClose={() => setPaletteOpen(false)}
      />
    </div>
  )
}
