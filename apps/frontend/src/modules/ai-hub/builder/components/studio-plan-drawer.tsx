import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'

import { Button, Drawer, Icon, Skeleton, StatusBadge } from '@/design-system'
import {
  useApiResource,
  type ApiResource,
} from '@/shared/hooks/use-api-resource'
import { formatShortTimestamp } from '@/shared/lib/date-time'

import {
  getCapability,
  getQualityPolicy,
  type BuilderPlan,
  type QualityPolicy,
} from '../builder-api'
import { planStatusLabel, planStatusTone, shortId } from '../builder-utils'
import styles from '../builder-studio.module.css'

export type StudioPlanDrawerProps = {
  open: boolean
  onClose: () => void
  projectId: string
  plans: BuilderPlan[]
  onPrefillPlanRequest: (text: string) => void
}

export function StudioPlanDrawer({
  open,
  onClose,
  projectId,
  plans,
  onPrefillPlanRequest,
}: StudioPlanDrawerProps) {
  const latest = plans[0] ?? null
  const capability = useApiResource(
    `studio-plan-capability:${projectId}:${latest?.capability_id ?? 'none'}`,
    (signal) =>
      getCapability(projectId, latest?.capability_id as string, signal),
    open && Boolean(latest) && Boolean(projectId),
  )
  const quality = useApiResource(
    `studio-plan-quality:${projectId}:${latest?.capability_id ?? 'none'}`,
    (signal) =>
      getQualityPolicy(projectId, latest?.capability_id as string, signal),
    open && Boolean(latest) && Boolean(projectId),
  )

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="发布准备 · Release Plan"
      description="后端真实计划与质量门禁；计划可准备不代表已经发布。"
      size="lg"
      footer={
        <div className={styles.drawerFooter}>
          <Button variant="secondary" size="sm" onClick={onClose}>
            关闭
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={RefreshCw}
            onClick={() => {
              capability.reload()
              quality.reload()
            }}
          >
            刷新状态
          </Button>
        </div>
      }
    >
      {plans.length === 0 ? (
        <div className={styles.planEmpty}>
          <div className={styles.planEmptyIcon} aria-hidden="true">
            <Icon icon={Sparkles} size="lg" />
          </div>
          <h3>尚无真实发布计划</h3>
          <p>
            发布计划由 Builder 的受控 prepare_release
            工具生成；后端未提供独立生成接口。
            本页不会保存模拟计划，也不会把计划生成当作正式发布。
          </p>
          <Button
            size="sm"
            onClick={() => {
              onPrefillPlanRequest(
                '请检查当前工作集，准备发布计划并说明依赖、校验与仍需用户确认的事项；不要自动发布。',
              )
              onClose()
            }}
          >
            填入发布准备需求
          </Button>
        </div>
      ) : (
        <div className={styles.planStack}>
          {latest ? (
            <div className={styles.planSummary}>
              <div>
                <span className={styles.planKicker}>最新计划</span>
                <h3>{latest.business_number}</h3>
                <p>
                  {latest.plan.capability_name ?? 'Capability 名称未提供'} ·{' '}
                  {latest.plan.execution_type ?? '执行类型未知'} ·{' '}
                  {formatShortTimestamp(latest.created_at)}
                </p>
              </div>
              <StatusBadge tone={planStatusTone(latest.status)}>
                {planStatusLabel(latest.status)}
              </StatusBadge>
            </div>
          ) : null}

          <dl className={styles.planMeta}>
            <div>
              <dt>Capability</dt>
              <dd>
                {capability.data?.name ?? latest?.plan.capability_name ?? '—'}
                <code>{shortId(latest?.capability_id)}</code>
              </dd>
            </div>
            <div>
              <dt>计划指纹</dt>
              <dd>
                <code>{latest?.fingerprint ?? '—'}</code>
              </dd>
            </div>
            <div>
              <dt>Capability 状态</dt>
              <dd>
                {capability.status === 'success' ? (
                  <StatusBadge
                    tone={
                      capability.data.status === 'published'
                        ? 'success'
                        : 'warning'
                    }
                  >
                    {capability.data.status === 'published'
                      ? '已发布'
                      : capability.data.status}
                  </StatusBadge>
                ) : capability.status === 'loading' ? (
                  '加载中…'
                ) : (
                  '不可读'
                )}
              </dd>
            </div>
          </dl>

          <section className={styles.planSection} aria-labelledby="plan-checks">
            <h3 id="plan-checks">校验与质量门禁</h3>
            {(latest?.plan.checks ?? []).length === 0 ? (
              <p className={styles.planMuted}>
                计划未包含 checks；本页不会把未知校验标绿。
              </p>
            ) : (
              <ul className={styles.checkList}>
                {latest?.plan.checks?.map((check, index) => (
                  <li
                    key={`${check.check}-${index}`}
                    data-ok={check.ok || undefined}
                  >
                    <Icon
                      icon={check.ok ? CheckCircle2 : AlertTriangle}
                      size="sm"
                    />
                    <span>
                      <strong>{check.check}</strong>
                      {check.detail ? <small>{check.detail}</small> : null}
                    </span>
                    <span>{check.ok ? '通过' : '未通过'}</span>
                  </li>
                ))}
              </ul>
            )}
            <QualityPolicyBlock quality={quality} latest={latest} />
          </section>

          <section className={styles.planSection} aria-labelledby="plan-deps">
            <h3 id="plan-deps">依赖快照</h3>
            <DependencyList
              label="Skills"
              items={latest?.plan.dependencies?.skills}
            />
            <DependencyList
              label="Tools"
              items={latest?.plan.dependencies?.tools}
            />
          </section>

          <section
            className={styles.planSection}
            aria-labelledby="plan-actions"
          >
            <h3 id="plan-actions">待执行操作</h3>
            <ActionList
              label="required_actions"
              items={latest?.plan.required_actions}
            />
            <ActionList label="requires" items={latest?.plan.requires} />
            {latest?.plan.note ? (
              <p className={styles.planNote}>{latest.plan.note}</p>
            ) : null}
          </section>

          <div className={styles.planWarning} role="status">
            <Icon icon={ShieldAlert} size="sm" />
            <div>
              <strong>本页不提供正式发布按钮</strong>
              <p>
                发布需要现有授权发布链路与 Page 03/后续页面确认；Builder
                不具备自动发布工具。 计划状态为 ready 仅表示后端计划可准备。
              </p>
            </div>
          </div>

          {plans.length > 1 ? (
            <section className={styles.planSection}>
              <h3>历史计划</h3>
              <ul className={styles.planHistory}>
                {plans.slice(1).map((plan) => (
                  <li key={plan.plan_id}>
                    <span>{plan.business_number}</span>
                    <StatusBadge tone={planStatusTone(plan.status)}>
                      {planStatusLabel(plan.status)}
                    </StatusBadge>
                    <small>{formatShortTimestamp(plan.created_at)}</small>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </Drawer>
  )
}

function QualityPolicyBlock({
  quality,
  latest,
}: {
  quality: ApiResource<QualityPolicy>
  latest: BuilderPlan | null
}) {
  if (!latest) return null
  if (quality.status === 'loading') {
    return <Skeleton variant="rect" height={44} />
  }
  if (quality.status === 'error') {
    if (quality.error.status === 404) {
      return (
        <div className={styles.qualityNotice}>
          <Icon icon={ShieldAlert} size="sm" />
          <span>当前 Capability 未配置质量策略；未配置不等于质量通过。</span>
        </div>
      )
    }
    return (
      <div className={styles.qualityNotice} data-tone="warning">
        <Icon icon={AlertTriangle} size="sm" />
        <span>
          {quality.error.status === 403
            ? '无权限读取质量策略（ai:quality:read）。'
            : '质量策略读取失败；本页不显示通过。'}
        </span>
      </div>
    )
  }
  const policy = quality.data
  if (!policy) return null
  return (
    <div className={styles.qualityBlock}>
      <div className={styles.qualityHead}>
        <strong>质量策略</strong>
        <StatusBadge tone={policy.enabled ? 'success' : 'neutral'}>
          {policy.enabled ? '已启用' : '未启用'}
        </StatusBadge>
      </div>
      <dl>
        <div>
          <dt>最低通过率</dt>
          <dd>{policy.min_pass_rate ?? '—'}%</dd>
        </div>
        <div>
          <dt>必需评测器</dt>
          <dd>{policy.required_evaluators?.length ?? 0}</dd>
        </div>
        <div>
          <dt>人工确认</dt>
          <dd>{policy.require_human ? '需要' : '不需要'}</dd>
        </div>
        <div>
          <dt>策略版本</dt>
          <dd>v{policy.version ?? '—'}</dd>
        </div>
      </dl>
    </div>
  )
}

function DependencyList({
  label,
  items,
}: {
  label: string
  items?: Array<{ asset_id: string; name: string; version: number }>
}) {
  if (!items || items.length === 0) {
    return <p className={styles.planMuted}>{label}：无锁定依赖</p>
  }
  return (
    <ul className={styles.dependencyList}>
      {items.map((item) => (
        <li key={`${label}-${item.asset_id}`}>
          <span>{item.name}</span>
          <code>{shortId(item.asset_id)}</code>
          <StatusBadge tone="neutral">v{item.version}</StatusBadge>
        </li>
      ))}
    </ul>
  )
}

function ActionList({ label, items }: { label: string; items?: string[] }) {
  if (!items || items.length === 0) {
    return <p className={styles.planMuted}>{label}：无</p>
  }
  return (
    <ul className={styles.actionList}>
      {items.map((item) => (
        <li key={`${label}-${item}`}>
          <code>{item}</code>
        </li>
      ))}
    </ul>
  )
}
