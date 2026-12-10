import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import {
  Button,
  EmptyState,
  Icon,
  Skeleton,
  StatusBadge,
  Surface,
} from '@/design-system'
import { isApiError } from '@/shared/api'
import type { ApiResource } from '@/shared/hooks/use-api-resource'

import styles from '../ai-hub.module.css'

type RecentPanelProps<T> = {
  title: string
  icon: LucideIcon
  allTarget: string
  allReason?: string
  allTo?: string
  canRead: boolean
  permissionCode: string
  resource: ApiResource<T[]>
  emptyTitle: string
  emptyDescription: string
  countLabel: (total: number) => string
  children: (items: T[]) => ReactNode
}

export function RecentPanel<T>({
  title,
  icon,
  allTarget,
  allReason,
  allTo,
  canRead,
  permissionCode,
  resource,
  emptyTitle,
  emptyDescription,
  countLabel,
  children,
}: RecentPanelProps<T>) {
  const data = resource.data
  const loading = resource.status === 'loading'
  const failed = resource.status === 'error'
  const forbidden =
    failed && isApiError(resource.error) && resource.error.status === 403
  const stale = failed && Boolean(data)
  const items = data?.slice(0, 3) ?? []

  return (
    <Surface className={styles.recentPanel}>
      <header className={styles.recentHead}>
        <h3>
          <Icon icon={icon} size="sm" />
          {title}
        </h3>
        {allTo ? (
          <Link className={styles.sectionAction} to={allTo}>
            全部 {allTarget}
          </Link>
        ) : (
          <span className={styles.sectionActionDisabled} title={allReason}>
            全部 {allTarget}
          </span>
        )}
      </header>

      {!canRead ? (
        <EmptyState
          size="compact"
          icon={icon}
          title={`无权限查看${title}`}
          description={`当前账号缺少 ${permissionCode}。`}
        />
      ) : loading && !data ? (
        <div
          className={styles.recentSkeleton}
          role="status"
          aria-label={`正在加载${title}`}
        >
          <Skeleton variant="rect" height={48} />
          <Skeleton variant="rect" height={48} />
          <Skeleton variant="rect" height={48} />
        </div>
      ) : failed && !data ? (
        <EmptyState
          size="compact"
          icon={icon}
          title={forbidden ? `无权限查看${title}` : `${title}加载失败`}
          description={
            forbidden
              ? `服务端拒绝了 ${permissionCode} 请求，不能用空数据代替。`
              : '其他区块仍可独立使用，可在此重试。'
          }
          action={
            forbidden ? undefined : (
              <Button variant="ghost" size="sm" onClick={resource.reload}>
                重试
              </Button>
            )
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          size="compact"
          icon={icon}
          title={emptyTitle}
          description={emptyDescription}
        />
      ) : (
        <>
          {stale ? (
            <p className={styles.recentStale} role="status">
              更新失败，显示上次加载的数据。
              <button type="button" onClick={resource.reload}>
                重试
              </button>
            </p>
          ) : null}
          <ul className={styles.recentList}>{children(items)}</ul>
          <p className={styles.recentScope}>{countLabel(data?.length ?? 0)}</p>
        </>
      )}
    </Surface>
  )
}

export type RecentRowProps = {
  icon: LucideIcon
  title: string
  meta: string
  statusLabel: string
  statusTone:
    | 'success'
    | 'failure'
    | 'warning'
    | 'running'
    | 'info'
    | 'intelligence'
    | 'neutral'
  targetNote: string
  to?: string
}

export function RecentRow({
  icon,
  title,
  meta,
  statusLabel,
  statusTone,
  targetNote,
  to,
}: RecentRowProps) {
  const body = (
    <>
      <span className={styles.recentIcon} aria-hidden="true">
        <Icon icon={icon} size="sm" />
      </span>
      <span className={styles.recentCopy}>
        <strong>{title}</strong>
        <small>{meta}</small>
        <span className={styles.recentTarget}>{targetNote}</span>
      </span>
      <StatusBadge tone={statusTone}>{statusLabel}</StatusBadge>
    </>
  )
  return (
    <li>
      {to ? (
        <Link className={styles.recentRow} to={to}>
          {body}
        </Link>
      ) : (
        <div className={styles.recentRow}>{body}</div>
      )}
    </li>
  )
}
