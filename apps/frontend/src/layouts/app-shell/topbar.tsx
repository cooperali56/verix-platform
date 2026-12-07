import { Menu } from 'lucide-react'
import { Icon, ThemeToggle } from '@/design-system'

import { navigationRegistry, type NavigationLocation } from './navigation'
import { UserMenu } from './sidebar'
import styles from './app-shell.module.css'

export function Breadcrumbs({ location }: { location?: NavigationLocation }) {
  return (
    <nav className={styles.breadcrumbs} aria-label="面包屑">
      <ol>
        {location ? (
          <>
            <li>
              {location.page
                ? (navigationRegistry.groups.find(
                    (group) => group.id === location.module.group,
                  )?.label ?? location.module.label)
                : location.module.label}
            </li>
            {location.page ? (
              <>
                <li aria-hidden="true">/</li>
                <li aria-current="page">{location.module.label}</li>
              </>
            ) : null}
          </>
        ) : null}
      </ol>
    </nav>
  )
}

export function TopBar({
  location,
  onOpenNavigation,
}: {
  location?: NavigationLocation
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
        <Breadcrumbs location={location} />
      </div>
      <div className={styles.topbarActions}>
        <ThemeToggle compact />
        <UserMenu />
      </div>
    </header>
  )
}
