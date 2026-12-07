import { NavLink } from 'react-router-dom'

import { useAuth } from '@/modules/auth'

import { buildModulePages, navigationRegistry } from './navigation'
import styles from './module-tabs.module.css'

export type ModuleTabsProps = {
  moduleId: string
  hideSingle?: boolean
}

export function ModuleTabs({ moduleId, hideSingle = false }: ModuleTabsProps) {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const module = navigationRegistry.modules.find((item) => item.id === moduleId)
  const pages = buildModulePages(moduleId, user, {
    dev: import.meta.env.DEV,
  })

  if (!module || pages.length === 0) return null
  if (hideSingle && pages.length === 1) return null

  return (
    <nav className={styles.tabs} aria-label={`${module.label}模块导航`}>
      <ul>
        {pages.map((page) => (
          <li key={page.id}>
            <NavLink
              to={page.to}
              className={({ isActive }) =>
                [styles.tab, isActive ? styles.active : '']
                  .filter(Boolean)
                  .join(' ')
              }
            >
              {page.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
