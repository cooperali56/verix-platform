import { NavLink, Outlet, useLocation } from 'react-router-dom'

import { PageHeader, Surface } from '@/design-system'
import { useAuth } from '@/modules/auth'
import {
  buildModulePages,
  findNavigationLocation,
} from '@/layouts/app-shell/navigation'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import styles from './platform-settings.module.css'

export function PlatformLayout() {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const pages = buildModulePages('platform', user, { dev: import.meta.env.DEV })
  const location = useLocation()
  const current = findNavigationLocation(location.pathname, user)
  useDocumentTitle(`${current?.page?.label ?? '系统设置'} · VERIX`)

  return (
    <div className={styles.page}>
      <PageHeader
        title="系统设置"
        description="管理平台级配置、审计、后台任务与运行状态。"
      />
      <div className={styles.layout}>
        <Surface
          variant="subtle"
          className={styles.index}
          role="navigation"
          aria-label="系统设置分类"
        >
          <div className={styles.indexTitle}>SYSTEM SETTINGS</div>
          {pages.map((page) => (
            <NavLink
              key={page.id}
              to={page.to}
              className={({ isActive }) =>
                [styles.indexItem, isActive ? styles.indexActive : '']
                  .filter(Boolean)
                  .join(' ')
              }
            >
              <span className={styles.indexDot} data-id={page.id} />
              {page.label}
            </NavLink>
          ))}
        </Surface>
        <div className={styles.content}>
          <Outlet />
        </div>
      </div>
    </div>
  )
}
