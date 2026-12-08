import { ArrowUpRight, Clock3, Search } from 'lucide-react'
import { Link as RouterLink } from 'react-router-dom'

import { Button, Icon, PageSection, Surface } from '@/design-system'
import type { RecentVisit } from '@/layouts/app-shell/recent-visits'

import type { HomeLink } from './home-links'
import styles from './home-page.module.css'

export function QuickAccess({
  links,
  recent,
  onOpenCommand,
}: {
  links: HomeLink[]
  recent: RecentVisit[]
  onOpenCommand: () => void
}) {
  return (
    <Surface className={styles.quickPanel}>
      <PageSection
        title="快捷访问"
        action={
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={Search}
            onClick={onOpenCommand}
          >
            查找入口
          </Button>
        }
      >
        <div className={styles.quickGrid}>
          {links.slice(0, 4).map((link) => (
            <RouterLink key={link.id} to={link.to} className={styles.quickLink}>
              <span
                className={styles.quickIcon}
                data-tone={link.tone}
                aria-hidden="true"
              >
                <Icon icon={link.displayIcon} size="md" />
              </span>
              <span className={styles.quickCopy}>
                <strong>{link.label}</strong>
                <small>{link.description}</small>
              </span>
              <Icon
                icon={ArrowUpRight}
                size="sm"
                className={styles.quickArrow}
              />
            </RouterLink>
          ))}
        </div>

        <div className={styles.recentStrip} aria-label="最近访问">
          <span className={styles.recentLabel}>
            <Icon icon={Clock3} size="sm" />
            最近访问
          </span>
          {recent.length > 0 ? (
            <div className={styles.recentLinks}>
              {recent.slice(0, 4).map((visit) => (
                <RouterLink
                  key={visit.to}
                  to={visit.to}
                  className={styles.recentLink}
                >
                  {visit.label}
                </RouterLink>
              ))}
            </div>
          ) : (
            <span className={styles.recentEmpty}>
              使用 <kbd>Ctrl / ⌘ K</kbd> 查找可访问入口
            </span>
          )}
        </div>
      </PageSection>
    </Surface>
  )
}
