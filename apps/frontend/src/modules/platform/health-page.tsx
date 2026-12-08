import {
  Activity,
  Clock3,
  Database,
  ListChecks,
  RefreshCw,
  Server,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import {
  Button,
  ErrorState,
  Skeleton,
  StatusBadge,
  Surface,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { useApiResource } from '@/shared/hooks/use-api-resource'

import {
  auditEvents,
  formatDateTime,
  servicesStatus,
  systemHealth,
  type AuditOutcome,
} from './api'
import styles from './platform-settings.module.css'

const OUTCOME_LABELS: Record<AuditOutcome, string> = {
  success: '成功',
  failure: '失败',
  denied: '拒绝',
}
const OUTCOME_TONES: Record<AuditOutcome, 'success' | 'failure' | 'warning'> = {
  success: 'success',
  failure: 'failure',
  denied: 'warning',
}

type ServiceState = {
  key: string
  name: string
  ok: boolean
  group: 'dependency' | 'task'
}

export function HealthPage() {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const canReadTasks = hasPermission(user, 'task:read')
  const canReadAudit = hasPermission(user, 'audit:read')
  const canReadConfig = hasPermission(user, 'config:read')
  const health = useApiResource('platform-health', systemHealth)
  const services = useApiResource(
    'platform-task-services',
    servicesStatus,
    canReadTasks,
  )
  const recent = useApiResource(
    'platform-health-audit',
    (signal) => auditEvents({ limit: 3, offset: 0 }, signal),
    canReadAudit,
  )

  const dependencies =
    health.status === 'success' ? health.data.dependencies : null
  const serviceStatus = services.status === 'success' ? services.data : null
  const healthy = health.status === 'success' && health.data.status === 'ready'
  const dependencyChecks = [
    Boolean(dependencies?.postgres),
    Boolean(dependencies?.redis),
    Boolean(dependencies?.rabbitmq),
  ]
  const taskChecks = canReadTasks
    ? [
        Boolean(serviceStatus?.worker),
        Boolean(serviceStatus?.beat),
        Boolean(serviceStatus?.broker),
      ]
    : []
  const dependencyOk = dependencyChecks.filter(Boolean).length
  const taskOk = taskChecks.filter(Boolean).length
  const queuePending = (serviceStatus?.queues ?? []).reduce(
    (sum, queue) => sum + queue.pending,
    0,
  )
  const serviceStates: ServiceState[] = [
    {
      key: 'postgres',
      name: 'PostgreSQL',
      ok: Boolean(dependencies?.postgres),
      group: 'dependency',
    },
    {
      key: 'redis',
      name: 'Redis',
      ok: Boolean(dependencies?.redis),
      group: 'dependency',
    },
    {
      key: 'rabbitmq',
      name: 'RabbitMQ',
      ok: Boolean(dependencies?.rabbitmq),
      group: 'dependency',
    },
    ...(canReadTasks
      ? [
          {
            key: 'worker',
            name: 'Task Worker',
            ok: Boolean(serviceStatus?.worker),
            group: 'task' as const,
          },
          {
            key: 'beat',
            name: 'Scheduler Beat',
            ok: Boolean(serviceStatus?.beat),
            group: 'task' as const,
          },
          {
            key: 'broker',
            name: 'Broker',
            ok: Boolean(serviceStatus?.broker),
            group: 'task' as const,
          },
        ]
      : []),
  ]
  const healthyServices = serviceStates.filter((service) => service.ok).length

  function refreshAll() {
    health.reload()
    services.reload()
    recent.reload()
  }

  return (
    <div className={styles.consoleGrid}>
      <div className={styles.stack}>
        <Surface className={styles.healthHero}>
          <div className={styles.panelHead}>
            <div>
              <h2>服务健康</h2>
              <span className={styles.panelMeta}>实时检查与任务服务状态</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={RefreshCw}
              onClick={refreshAll}
            >
              刷新
            </Button>
          </div>
          <div className={styles.healthBody}>
            {health.status === 'loading' ? (
              <Skeleton lines={5} />
            ) : health.status === 'error' ? (
              <ErrorState
                title="健康状态加载失败"
                description={health.error.message}
                onRetry={health.reload}
              />
            ) : (
              <>
                <div className={styles.metrics}>
                  <div className={styles.metric} data-tone="information">
                    <span>依赖正常</span>
                    <div className={styles.metricNumber}>
                      {dependencyOk}
                      <small>/ 3</small>
                    </div>
                  </div>
                  <div className={styles.metric} data-tone="success">
                    <span>任务服务</span>
                    <div className={styles.metricNumber}>
                      {canReadTasks ? taskOk : '—'}
                      {canReadTasks ? <small>/ 3</small> : null}
                    </div>
                  </div>
                  <div className={styles.metric} data-tone="warning">
                    <span>队列积压</span>
                    <div className={styles.metricNumber}>
                      {canReadTasks ? queuePending : '—'}
                      {canReadTasks ? <small>个</small> : null}
                    </div>
                  </div>
                </div>
                <div className={styles.healthSummary}>
                  <span
                    className={styles.healthSymbol}
                    data-tone={healthy ? 'success' : 'failure'}
                  >
                    <Activity size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>{healthy ? '运行正常' : '服务不可用'}</strong>
                    <span>
                      {healthy
                        ? '健康检查通过'
                        : '健康检查未通过，请检查依赖与任务服务'}
                    </span>
                  </div>
                  <StatusBadge tone={healthy ? 'success' : 'failure'}>
                    {healthy ? '可用' : '不可用'}
                  </StatusBadge>
                </div>
                <div
                  className={styles.healthStrip}
                  role="img"
                  aria-label={`${healthyServices} 个服务正常，共 ${serviceStates.length} 个`}
                >
                  {serviceStates.map((service) => (
                    <span
                      key={service.key}
                      data-ok={service.ok || undefined}
                      title={`${service.name}：${service.ok ? '正常' : '异常'}`}
                    />
                  ))}
                </div>
                <div className={styles.legendRow}>
                  <span className={styles.legendItem} data-tone="success">
                    <i /> 正常
                  </span>
                  <span className={styles.legendItem} data-tone="failure">
                    <i /> 异常
                  </span>
                  <span className={styles.muted}>当前检查项</span>
                </div>
                {canReadTasks && services.status === 'error' ? (
                  <p className={styles.muted}>
                    任务服务状态暂不可用：{services.error.message}
                  </p>
                ) : null}
              </>
            )}
          </div>
        </Surface>

        {canReadAudit ? (
          <Surface className={styles.panel}>
            <div className={styles.panelHead}>
              <div>
                <h2>最近事件</h2>
                <span className={styles.panelMeta}>最近 3 条审计事件</span>
              </div>
              <Link className={styles.inlineLink} to="/app/platform/audit">
                查看全部
              </Link>
            </div>
            <div className={styles.panelBody}>
              {recent.status === 'loading' ? (
                <Skeleton lines={3} />
              ) : recent.status === 'error' ? (
                <ErrorState
                  title="最近事件加载失败"
                  description={recent.error.message}
                  onRetry={recent.reload}
                />
              ) : (recent.data?.items ?? []).length === 0 ? (
                <p className={styles.muted}>暂无审计事件。</p>
              ) : (
                <div className={styles.eventList}>
                  {(recent.data?.items ?? []).map((event) => (
                    <div className={styles.eventRow} key={event.id}>
                      <div>
                        <strong>{event.action}</strong>
                        <span className={styles.muted}>
                          {event.module} · {event.actor_id ?? '系统'} ·{' '}
                          {formatDateTime(event.occurred_at)}
                        </span>
                      </div>
                      <StatusBadge tone={OUTCOME_TONES[event.outcome]}>
                        {OUTCOME_LABELS[event.outcome]}
                      </StatusBadge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Surface>
        ) : null}
      </div>

      <div className={styles.stack}>
        <Surface className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h2>服务详情</h2>
              <span className={styles.panelMeta}>依赖与任务运行组件</span>
            </div>
          </div>
          <div className={styles.panelBody}>
            {health.status === 'loading' ? (
              <Skeleton lines={4} />
            ) : health.status === 'error' ? (
              <p className={styles.muted}>依赖状态暂不可用。</p>
            ) : (
              <>
                <div className={styles.healthTop}>
                  <ServiceRing
                    total={serviceStates.length}
                    healthy={healthyServices}
                  />
                  <div>
                    <strong
                      className={styles.healthHeadline}
                      data-ok={healthy || undefined}
                    >
                      {healthyServices === serviceStates.length
                        ? '全部服务正常'
                        : `${serviceStates.length - healthyServices} 个服务异常`}
                    </strong>
                    <span className={styles.muted}>
                      {healthyServices} / {serviceStates.length} 项正常
                    </span>
                  </div>
                </div>
                <div className={styles.serviceList}>
                  {serviceStates.map((service) => (
                    <div className={styles.serviceRow} key={service.key}>
                      <span className={styles.serviceIcon}>
                        {service.group === 'dependency' ? (
                          <Database size={15} aria-hidden="true" />
                        ) : (
                          <Server size={15} aria-hidden="true" />
                        )}
                      </span>
                      <span className={styles.grow}>{service.name}</span>
                      <StatusBadge tone={service.ok ? 'success' : 'failure'}>
                        {service.ok ? '正常' : '异常'}
                      </StatusBadge>
                    </div>
                  ))}
                </div>
                {canReadTasks && (serviceStatus?.queues ?? []).length > 0 ? (
                  <div className={styles.queueList}>
                    {(serviceStatus?.queues ?? []).map((queue) => (
                      <div className={styles.queueRow} key={queue.name}>
                        <span className={styles.mono}>{queue.name}</span>
                        <span className={styles.muted}>
                          {queue.pending} 个待处理
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </>
            )}
          </div>
        </Surface>

        <Surface className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h2>管理入口</h2>
              <span className={styles.panelMeta}>按当前权限显示</span>
            </div>
          </div>
          <div className={styles.panelBody}>
            <div className={styles.managementList}>
              {canReadConfig ? (
                <>
                  <Link
                    className={styles.managementRow}
                    to="/app/platform/general"
                  >
                    <SlidersHorizontal size={17} aria-hidden="true" />
                    系统参数
                  </Link>
                  <Link
                    className={styles.managementRow}
                    to="/app/platform/security"
                  >
                    <ShieldCheck size={17} aria-hidden="true" />
                    认证与安全
                  </Link>
                </>
              ) : null}
              {canReadTasks ? (
                <>
                  <Link
                    className={styles.managementRow}
                    to="/app/platform/tasks"
                  >
                    <ListChecks size={17} aria-hidden="true" />
                    后台任务
                  </Link>
                  <Link
                    className={styles.managementRow}
                    to="/app/platform/schedule"
                  >
                    <Clock3 size={17} aria-hidden="true" />
                    调度管理
                  </Link>
                </>
              ) : null}
            </div>
          </div>
        </Surface>
      </div>
    </div>
  )
}

function ServiceRing({ healthy, total }: { healthy: number; total: number }) {
  const ratio = total > 0 ? healthy / total : 0
  const circumference = 2 * Math.PI * 43
  return (
    <svg
      className={styles.ring}
      viewBox="0 0 110 110"
      role="img"
      aria-label={`${healthy} 个服务正常，共 ${total} 个`}
    >
      <circle cx="55" cy="55" r="43" className={styles.ringTrack} />
      <circle
        cx="55"
        cy="55"
        r="43"
        className={styles.ringValue}
        strokeDasharray={`${circumference * ratio} ${circumference}`}
        transform="rotate(-90 55 55)"
      />
      <text x="55" y="62" textAnchor="middle">
        {healthy}/{total}
      </text>
    </svg>
  )
}
