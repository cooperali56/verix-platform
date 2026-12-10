import {
  Activity,
  Boxes,
  Database,
  RefreshCw,
  Server,
  type LucideIcon,
} from 'lucide-react'

import { Button, EmptyState, Icon, Skeleton, Surface } from '@/design-system'
import type { ApiResource } from '@/shared/hooks/use-api-resource'

import type { Readiness } from './api'
import styles from './home-page.module.css'

const CIRCUMFERENCE = 2 * Math.PI * 29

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

  return (
    <Surface variant="ink" className={styles.healthCard}>
      <div className={styles.cardHead}>
        <h2 className={styles.inkTitle}>运行状态</h2>
        {data ? (
          <span
            className={isReady ? styles.inkPillOk : styles.inkPillBad}
            role="status"
          >
            <span className={styles.pulseDot} aria-hidden="true" />
            {healthyCount}/{total} {isReady ? '正常' : '异常'}
          </span>
        ) : null}
      </div>

      {!data && state.status === 'loading' ? (
        <div className={styles.healthSkeleton}>
          <Skeleton height={80} />
          <Skeleton lines={3} height={36} />
        </div>
      ) : !data && state.status === 'error' ? (
        <EmptyState
          size="compact"
          icon={Activity}
          title="运行状态暂不可用"
          action={
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={RefreshCw}
              onClick={onRetry}
            >
              重试
            </Button>
          }
        />
      ) : (
        <>
          <div className={styles.healthHero}>
            <svg
              width="64"
              height="64"
              viewBox="0 0 72 72"
              className={styles.healthRing}
              role="img"
              aria-label={`${healthyCount}/${total} 项依赖正常`}
            >
              <circle
                cx="36"
                cy="36"
                r="29"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.14"
                strokeWidth="6"
              />
              <circle
                cx="36"
                cy="36"
                r="29"
                fill="none"
                stroke={
                  isReady
                    ? 'var(--vx-color-ink-success)'
                    : 'var(--vx-color-ink-danger)'
                }
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${(healthyCount / total) * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                transform="rotate(-90 36 36)"
              />
              <text
                x="36"
                y="41"
                textAnchor="middle"
                fill="var(--vx-color-text-inverse)"
                fontSize="14.5"
                fontWeight="700"
                className="vx-mono vx-tabular"
              >
                {healthyCount}/{total}
              </text>
            </svg>
            <div>
              <div className={styles.healthStatus}>
                {isReady ? '运行正常' : '需关注'}
              </div>
              <div className={styles.healthSub}>
                {isReady ? '核心依赖就绪' : '存在异常依赖'}
              </div>
            </div>
          </div>

          <ul className={styles.depList}>
            {SERVICES.map((service) => {
              const ok = Boolean(dependencies?.[service.key])
              return (
                <li key={service.key} className={styles.depRow}>
                  <span className={styles.depLeft}>
                    <Icon
                      icon={service.icon}
                      size="sm"
                      className={styles.depIcon}
                    />
                    <span>{service.label}</span>
                  </span>
                  <span className={ok ? styles.inkPillOk : styles.inkPillBad}>
                    {ok ? '正常' : '异常'}
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Surface>
  )
}
