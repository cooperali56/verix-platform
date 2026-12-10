import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'

import {
  Button,
  ErrorState,
  Skeleton,
  StatusBadge,
  useToast,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError, userMessage } from '@/shared/api/errors'
import { formatShortDateTime } from '@/shared/lib/date-time'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  servicesStatus,
  systemHealth,
  type Readiness,
  type ServicesStatus,
} from './api'
import { PlatformWorkspace } from './platform-workspace'
import styles from './platform-workspace.module.css'

export function HealthPage() {
  useDocumentTitle('运行状态 · VERIX')
  const { state } = useAuth()
  const { toast } = useToast()
  const authUser = state.status === 'authenticated' ? state.user : null
  const canReadTasks = hasPermission(authUser, 'task:read')

  const [readiness, setReadiness] = useState<Readiness | null>(null)
  const [services, setServices] = useState<ServicesStatus | null>(null)
  const [checkedAt, setCheckedAt] = useState<string>('—')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<{
    message: string
    requestId?: string
  } | null>(null)
  const [tick, setTick] = useState(0)

  const reload = useCallback(() => {
    setRefreshing(true)
    setTick((current) => current + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const requests: [Promise<Readiness>, Promise<ServicesStatus | null>] = [
      systemHealth(controller.signal),
      canReadTasks
        ? servicesStatus(controller.signal).catch(() => null)
        : Promise.resolve(null),
    ]

    Promise.all(requests)
      .then(([healthData, serviceData]) => {
        setReadiness(healthData)
        setServices(serviceData)
        setCheckedAt(formatShortDateTime(new Date()))
        setError(null)
        setLoading(false)
        setRefreshing(false)
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return
        setError({
          message: userMessage(caught, '无法读取系统运行状态。'),
          requestId: isApiError(caught) ? caught.requestId : undefined,
        })
        setLoading(false)
        setRefreshing(false)
      })

    return () => controller.abort()
  }, [canReadTasks, tick])

  const deps = [
    {
      key: 'postgres',
      name: 'PostgreSQL',
      role: '主关系数据库',
      ok: readiness?.dependencies.postgres ?? false,
      bar: styles.dotCobalt ?? '',
    },
    {
      key: 'redis',
      name: 'Redis',
      role: '缓存与会话存储',
      ok: readiness?.dependencies.redis ?? false,
      bar: styles.dotVermilion ?? '',
    },
    {
      key: 'rabbitmq',
      name: 'RabbitMQ',
      role: '异步消息代理',
      ok: readiness?.dependencies.rabbitmq ?? false,
      bar: styles.dotMarigold ?? '',
    },
  ]

  const onlineDeps = deps.filter((item) => item.ok).length
  const ready = readiness?.status === 'ready'
  const queueMax = Math.max(
    10,
    ...(services?.queues.map((item) => item.pending) ?? [0]),
  )

  return (
    <PlatformWorkspace
      actions={
        <Button
          variant="vermilion"
          leadingIcon={RefreshCw}
          loading={refreshing}
          onClick={() => {
            reload()
            toast('已发起实时巡检', 'default')
          }}
        >
          立即巡检
        </Button>
      }
    >
      {error ? (
        <div className={`${styles.card} ${styles.pad}`}>
          <ErrorState
            title={error.message}
            requestId={error.requestId}
            onRetry={reload}
          />
        </div>
      ) : loading ? (
        <div className={`${styles.card} ${styles.pad}`}>
          <Skeleton lines={5} />
        </div>
      ) : (
        <>
          <section className={styles.grid4} aria-label="核心依赖健康状态">
            <div
              className={`${styles.card} ${styles.cardInk} ${styles.metricPad}`}
            >
              <div className={styles.metricTop}>
                <span className={styles.labelWithDot}>
                  <span
                    className={`${styles.dot} ${ready ? styles.dotInkSuccess : styles.dotInkDanger}`}
                  />
                  系统就绪
                </span>
                <span
                  className={ready ? styles.inkBadgeOk : styles.inkBadgeErr}
                >
                  {ready ? 'READY' : 'DEGRADED'}
                </span>
              </div>
              <div className={styles.metricVal}>
                {onlineDeps}
                <span className={styles.metricDenom}>
                  {' '}
                  / {deps.length} 在线
                </span>
              </div>
              <div className={styles.previewMeta}>上次检测 {checkedAt}</div>
            </div>

            {deps.map((dep) => (
              <div key={dep.key} className={`${styles.card} ${styles.depCard}`}>
                <span
                  className={`${styles.topBar} ${dep.bar}`}
                  aria-hidden="true"
                />
                <div className={styles.depHeader}>
                  <div>
                    <div className={styles.depTitle}>{dep.name}</div>
                    <div className={styles.depSub}>{dep.role}</div>
                  </div>
                  <StatusBadge tone={dep.ok ? 'success' : 'failure'} dot>
                    {dep.ok ? '正常' : '异常'}
                  </StatusBadge>
                </div>
                <div className={styles.track}>
                  <div
                    className={`${styles.fill} ${dep.ok ? dep.bar : styles.dotVermilion}`}
                    style={{ width: dep.ok ? '100%' : '18%' }}
                  />
                </div>
              </div>
            ))}
          </section>

          {services ? (
            <section className={`${styles.card} ${styles.sectionCard}`}>
              <div className={styles.sectionHead}>
                <h2 className={styles.sectionTitle}>异步执行引擎与队列</h2>
                <div className={styles.badgeRow}>
                  <StatusBadge
                    tone={services.worker ? 'success' : 'failure'}
                    dot
                  >
                    Worker {services.worker ? '在线' : '离线'}
                  </StatusBadge>
                  <StatusBadge tone={services.beat ? 'success' : 'failure'} dot>
                    Beat {services.beat ? '在线' : '离线'}
                  </StatusBadge>
                  <StatusBadge
                    tone={services.broker ? 'success' : 'failure'}
                    dot
                  >
                    Broker {services.broker ? '连通' : '断开'}
                  </StatusBadge>
                  <StatusBadge
                    tone={services.redis ? 'success' : 'failure'}
                    dot
                  >
                    Redis {services.redis ? '连通' : '断开'}
                  </StatusBadge>
                </div>
              </div>

              {services.queues.length === 0 ? (
                <span className={styles.muted}>当前无活跃队列</span>
              ) : (
                <div className={styles.queueList}>
                  {services.queues.map((queue) => (
                    <div key={queue.name} className={styles.queueRow}>
                      <span className={styles.queueName}>{queue.name}</span>
                      <div className={styles.track}>
                        <div
                          className={`${styles.fill} ${styles.dotCobalt}`}
                          style={{
                            width: `${Math.min(100, Math.round((queue.pending / queueMax) * 100))}%`,
                          }}
                        />
                      </div>
                      <span className={styles.queueCount}>
                        待处理 {queue.pending}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : null}
        </>
      )}
    </PlatformWorkspace>
  )
}
