import {
  Activity,
  ArrowRight,
  Boxes,
  Database,
  RefreshCw,
  Server,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link as RouterLink } from 'react-router-dom'

import { Button, EmptyState, Icon, Skeleton, Surface } from '@/design-system'
import type { ApiResource } from '@/shared/hooks/use-api-resource'

import type { Readiness } from './api'
import styles from './home-page.module.css'

const CIRCUMFERENCE = 2 * Math.PI * 30

const SERVICES: Array<{
  key: keyof Readiness['dependencies']
  label: string
  icon: LucideIcon
}> = [
  { key: 'postgres', label: 'PostgreSQL', icon: Database },
  { key: 'redis', label: 'Redis', icon: Boxes },
  { key: 'rabbitmq', label: 'RabbitMQ', icon: Server },
]

export function HealthCard({
  state,
  onRetry,
}: {
  state: ApiResource<Readiness>
  onRetry: () => void
}) {
  const data = state.data
  const dependencies = data?.dependencies
  const healthyCount = dependencies
    ? SERVICES.filter((service) => dependencies[service.key]).length
    : 0
  const total = SERVICES.length
  const isReady = data?.status === 'ready' && healthyCount === total
  const isStale = state.status === 'error' && Boolean(data)

  return (
    <Surface className={styles.healthPanel}>
      <div className={styles.panelHead}>
        <div>
          <h2>运行状态</h2>
        </div>
        <Icon icon={Activity} size="md" className={styles.panelHeadIcon} />
      </div>

      {!data && state.status === 'loading' ? (
        <div className={styles.healthSkeletons}>
          <Skeleton width={72} height={72} />
          <Skeleton lines={3} />
        </div>
      ) : !data && state.status === 'error' ? (
        <EmptyState
          size="compact"
          icon={Activity}
          title="运行状态暂不可用"
          action={
            <Button variant="ghost" size="sm" onClick={onRetry}>
              重试
            </Button>
          }
        />
      ) : (
        <>
          <div className={styles.healthHead}>
            <svg
              className={styles.healthRing}
              viewBox="0 0 72 72"
              role="img"
              aria-label={`${healthyCount} / ${total} 项依赖正常`}
            >
              <circle
                cx="36"
                cy="36"
                r="30"
                className={styles.ringTrack}
                strokeWidth="6"
                fill="none"
              />
              <circle
                cx="36"
                cy="36"
                r="30"
                className={isReady ? styles.ringOk : styles.ringWarn}
                strokeWidth="6"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${(healthyCount / total) * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                transform="rotate(-90 36 36)"
              />
              <text
                x="36"
                y="41"
                textAnchor="middle"
                className={styles.ringText}
              >
                {healthyCount}/{total}
              </text>
            </svg>
            <div>
              <strong>{isReady ? '运行正常' : '需关注'}</strong>
              <p>
                {healthyCount} 项依赖报告正常
                {isStale ? ' · 显示上次结果' : ''}
              </p>
            </div>
          </div>

          <ul className={styles.serviceList}>
            {SERVICES.map((service) => {
              const ok = Boolean(dependencies?.[service.key])
              return (
                <li key={service.key} className={styles.serviceRow}>
                  <Icon icon={service.icon} size="sm" />
                  <span>{service.label}</span>
                  <span
                    className={ok ? styles.serviceOk : styles.serviceBad}
                    aria-label={`${service.label} ${ok ? '正常' : '异常'}`}
                  >
                    {ok ? '正常' : '异常'}
                  </span>
                </li>
              )
            })}
          </ul>

          {isStale ? (
            <p className={styles.staleNote}>
              刷新失败，显示上次健康检查结果。
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={RefreshCw}
                onClick={onRetry}
              >
                重试
              </Button>
            </p>
          ) : null}

          <RouterLink className={styles.panelLink} to="/app/platform/health">
            查看运行状态 <Icon icon={ArrowRight} size="sm" />
          </RouterLink>
        </>
      )}
    </Surface>
  )
}
