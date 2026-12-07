import { RefreshCw } from 'lucide-react'

import {
  Button,
  ErrorState,
  PageSection,
  Skeleton,
  StatusBadge,
  Surface,
  type StatusTone,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { useApiResource } from '@/shared/hooks/use-api-resource'

import { servicesStatus, systemHealth } from './api'
import styles from './platform-settings.module.css'

export function HealthPage() {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const canReadTasks = hasPermission(user, 'task:read')
  const health = useApiResource('platform-health', systemHealth)
  const services = useApiResource(
    'platform-task-services',
    servicesStatus,
    canReadTasks,
  )
  const dependencies =
    health.status === 'success' ? health.data.dependencies : null
  const serviceStatus = services.status === 'success' ? services.data : null
  const healthy = health.status === 'success' && health.data.status === 'ready'

  return (
    <div className={styles.stack}>
      <Surface className={styles.panel}>
        <PageSection
          title="运行状态"
          description="来自真实健康检查与任务服务状态；未知或不可用不会被显示为正常。"
          action={
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={RefreshCw}
              onClick={() => {
                health.reload()
                services.reload()
              }}
            >
              刷新
            </Button>
          }
        >
          {health.status === 'loading' ? (
            <Skeleton lines={4} />
          ) : health.status === 'error' ? (
            <ErrorState
              title="健康状态加载失败"
              description={health.error.message}
              onRetry={health.reload}
            />
          ) : (
            <div className={styles.healthGrid}>
              <HealthItem
                label="整体状态"
                value={healthy ? '可用' : '不可用'}
                ok={healthy}
              />
              <HealthItem
                label="PostgreSQL"
                value={dependencies?.postgres ? '正常' : '异常'}
                ok={Boolean(dependencies?.postgres)}
              />
              <HealthItem
                label="Redis"
                value={dependencies?.redis ? '正常' : '异常'}
                ok={Boolean(dependencies?.redis)}
              />
              <HealthItem
                label="RabbitMQ"
                value={dependencies?.rabbitmq ? '正常' : '异常'}
                ok={Boolean(dependencies?.rabbitmq)}
              />
            </div>
          )}
        </PageSection>
      </Surface>
      <Surface className={styles.panel}>
        <PageSection
          title="任务服务"
          description="Worker、Beat、Broker、Redis 与队列积压；需要 task:read。"
          action={
            services.status === 'success' ? (
              <StatusBadge
                tone={
                  serviceStatus?.worker && serviceStatus?.beat
                    ? 'success'
                    : 'warning'
                }
              >
                {serviceStatus?.worker && serviceStatus?.beat
                  ? '运行中'
                  : '需关注'}
              </StatusBadge>
            ) : null
          }
        >
          {!canReadTasks ? (
            <p className={styles.muted}>
              当前账号缺少 task:read，无法查看任务服务状态。
            </p>
          ) : services.status === 'loading' ? (
            <Skeleton lines={4} />
          ) : services.status === 'error' ? (
            <ErrorState
              title="任务服务状态加载失败"
              description={services.error.message}
              onRetry={services.reload}
            />
          ) : (
            <div className={styles.stack}>
              <div className={styles.healthGrid}>
                <HealthItem
                  label="Worker"
                  value={serviceStatus?.worker ? '在线' : '离线'}
                  ok={Boolean(serviceStatus?.worker)}
                />
                <HealthItem
                  label="Beat"
                  value={serviceStatus?.beat ? '在线' : '离线'}
                  ok={Boolean(serviceStatus?.beat)}
                />
                <HealthItem
                  label="Broker"
                  value={serviceStatus?.broker ? '正常' : '异常'}
                  ok={Boolean(serviceStatus?.broker)}
                />
                <HealthItem
                  label="Redis"
                  value={serviceStatus?.redis ? '正常' : '异常'}
                  ok={Boolean(serviceStatus?.redis)}
                />
              </div>
              <div className={styles.healthGrid}>
                {(serviceStatus?.queues ?? []).map((queue) => (
                  <HealthItem
                    key={queue.name}
                    label={`队列 · ${queue.name}`}
                    value={`${queue.pending} 个待处理`}
                    ok={queue.pending === 0}
                  />
                ))}
              </div>
            </div>
          )}
        </PageSection>
      </Surface>
    </div>
  )
}

function HealthItem({
  label,
  value,
  ok,
}: {
  label: string
  value: string
  ok: boolean
}) {
  const tone: StatusTone = ok ? 'success' : 'failure'
  return (
    <div className={styles.healthItem}>
      <span className={styles.muted}>{label}</span>
      <strong>{value}</strong>
      <StatusBadge tone={tone}>{ok ? '正常' : '异常'}</StatusBadge>
    </div>
  )
}
