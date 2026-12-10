import { ArrowRight, LockKeyhole, Search, Sparkles } from 'lucide-react'

import { Icon, Input, Surface } from '@/design-system'

import { CAPABILITY_DISCOVERY_GAP } from '../api'
import styles from '../ai-hub.module.css'

export type CapabilityDiscoveryProps = {
  canRead: boolean
  canExecute: boolean
}

export function CapabilityDiscovery({
  canRead,
  canExecute,
}: CapabilityDiscoveryProps) {
  return (
    <section className={styles.section} aria-labelledby="ai-capabilities-title">
      <header className={styles.sectionHead}>
        <div>
          <h2 id="ai-capabilities-title">发现 AI 能力</h2>
          <p>选择可调用的正式 Capability，开始真实任务。</p>
        </div>
        <span
          className={styles.sectionActionDisabled}
          title="Capabilities 页面尚未交付（Page 03）。"
        >
          全部能力
          <Icon icon={ArrowRight} size="sm" />
        </span>
      </header>

      {!canRead ? (
        <Surface variant="subtle" className={styles.gatePanel}>
          <span className={styles.gateIcon} aria-hidden="true">
            <Icon icon={LockKeyhole} size="lg" />
          </span>
          <div className={styles.gateCopy}>
            <h3>无权限查看 AI 能力</h3>
            <p>
              当前账号缺少
              ai:capability:read。能力列表不会以空数据代替权限不足。
            </p>
          </div>
        </Surface>
      ) : (
        <Surface variant="subtle" className={styles.gatePanel}>
          <span className={styles.gateIcon} aria-hidden="true">
            <Icon icon={Sparkles} size="lg" />
          </span>
          <div className={styles.gateCopy}>
            <div className={styles.gateTitleRow}>
              <h3>{CAPABILITY_DISCOVERY_GAP.title}</h3>
              <span className={styles.blockedBadge}>BLOCKED</span>
            </div>
            <p>{CAPABILITY_DISCOVERY_GAP.description}</p>
            <p className={styles.gateRequirement}>
              {CAPABILITY_DISCOVERY_GAP.requirement}
            </p>
            {!canExecute ? (
              <p className={styles.gateRequirement}>
                当前账号同时缺少 ai:run:submit，只能查看能力信息。
              </p>
            ) : null}
          </div>
        </Surface>
      )}

      <div className={styles.discoveryToolbar}>
        <Input
          aria-label="搜索能力"
          placeholder="搜索能力（目录接口接入后启用）"
          leadingIcon={Search}
          disabled
        />
        <p>
          仅展示已发布、已启用且当前账号有权执行的正式能力；不会自动选择草稿或未授权版本。
        </p>
      </div>
    </section>
  )
}
