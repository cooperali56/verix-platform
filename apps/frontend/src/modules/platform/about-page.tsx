import { ArrowUpRight, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

import {
  BrandMark,
  ErrorState,
  PageSection,
  Skeleton,
  Surface,
} from '@/design-system'
import { useApiResource } from '@/shared/hooks/use-api-resource'

import { publicDefaults, systemVersion } from './api'
import styles from './platform-settings.module.css'

export function AboutPage() {
  const version = useApiResource('platform-version', systemVersion)
  const defaults = useApiResource('platform-defaults', publicDefaults)
  if (version.status === 'loading' || defaults.status === 'loading')
    return (
      <Surface className={styles.panel}>
        <Skeleton lines={5} />
      </Surface>
    )
  if (version.status === 'error')
    return (
      <ErrorState
        title="系统信息加载失败"
        description={version.error.message}
        onRetry={version.reload}
      />
    )
  if (defaults.status === 'error')
    return (
      <ErrorState
        title="公开默认配置加载失败"
        description={defaults.error.message}
        onRetry={defaults.reload}
      />
    )
  const info = version.data
  const value = defaults.data
  if (!info || !value)
    return (
      <ErrorState title="系统信息不可用" description="服务未返回完整信息。" />
    )
  return (
    <div className={styles.aboutLayout}>
      <Surface className={styles.panel}>
        <PageSection title="版本与构建">
          <div className={styles.aboutIdentity}>
            <BrandMark size="lg" />
            <div>
              <h2>VERIX</h2>
              <span className={styles.mono}>
                Platform {info.platform_version}
              </span>
            </div>
          </div>
          <div className={styles.aboutGrid}>
            <Info label="平台版本" value={info.platform_version} />
            <Info label="API 版本" value={info.api_version} />
            <Info label="配置版本" value={String(value.version)} />
          </div>
        </PageSection>
      </Surface>

      <div className={styles.stack}>
        <Surface className={styles.panel}>
          <PageSection title="公开默认配置">
            <div className={styles.aboutGrid}>
              <Info label="平台名称" value={value.platform_name} />
              <Info label="默认主题" value={value.default_theme} />
              <Info label="默认语言" value={value.default_locale} />
              <Info label="默认密度" value={value.default_density} />
            </div>
          </PageSection>
        </Surface>

        <Surface className={styles.panel}>
          <PageSection title="系统状态">
            <div className={styles.aboutStatus}>
              <span className={styles.healthSymbol} data-tone="success">
                <ShieldCheck size={20} aria-hidden="true" />
              </span>
              <div>
                <strong>查看实时运行状态</strong>
                <span className={styles.muted}>
                  健康、依赖和任务服务在运行状态页检查。
                </span>
              </div>
              <Link className={styles.inlineLink} to="/app/platform/health">
                运行状态
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </PageSection>
        </Surface>
      </div>
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.healthItem}>
      <span className={styles.muted}>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
