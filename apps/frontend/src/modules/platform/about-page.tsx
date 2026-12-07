import { ErrorState, PageSection, Skeleton, Surface } from '@/design-system'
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
    <div className={styles.stack}>
      <Surface className={styles.panel}>
        <PageSection
          title="系统信息"
          description="仅展示已允许公开的版本与服务元数据，不包含环境变量、连接串或内部路径。"
        >
          <div className={styles.aboutGrid}>
            <Info label="平台版本" value={info.platform_version} />
            <Info label="API 版本" value={info.api_version} />
            <Info label="配置版本" value={String(value.version)} />
            <Info label="平台名称" value={value.platform_name} />
            <Info label="默认主题" value={value.default_theme} />
            <Info label="默认语言" value={value.default_locale} />
            <Info label="默认密度" value={value.default_density} />
          </div>
        </PageSection>
      </Surface>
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
