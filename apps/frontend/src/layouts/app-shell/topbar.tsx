import { Menu } from 'lucide-react'
import { useLocation } from 'react-router-dom'

import { Icon, ThemeToggle } from '@/design-system'

import type { NavigationGroup } from './navigation'
import { findNavigationItem } from './navigation'
import { UserMenu } from './sidebar'
import styles from './app-shell.module.css'

export function Breadcrumbs({ groups }: { groups: NavigationGroup[] }) {
  const { pathname } = useLocation()
  const current = findNavigationItem(pathname, groups)

  return (
    <nav className={styles.breadcrumbs} aria-label="面包屑">
      <ol>
        <li className={styles.breadcrumbRoot}>VERIX</li>
        {current ? (
          <>
            <li aria-hidden="true">/</li>
            <li>{current.group.label}</li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">{current.item.label}</li>
          </>
        ) : null}
      </ol>
    </nav>
  )
}

export function TopBar({
  groups,
  onOpenNavigation,
}: {
  groups: NavigationGroup[]
  onOpenNavigation: () => void
}) {
  return (
    <header className={styles.topbar}>
      <div className={styles.topbarLeft}>
        <button
          type="button"
          className={styles.mobileMenu}
          onClick={onOpenNavigation}
          aria-label="打开导航"
        >
          <Icon icon={Menu} size="sm" />
        </button>
        <Breadcrumbs groups={groups} />
      </div>
      <div className={styles.topbarActions}>
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  )
}
