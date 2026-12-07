import { useState } from 'react'

import {
  Alert,
  Button,
  ConfirmDialog,
  ErrorState,
  FormField,
  Input,
  PageSection,
  Skeleton,
  Surface,
  useToast,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError } from '@/shared/api'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { useUnsavedChanges } from '@/shared/lib/use-unsaved-changes'

import {
  CONFIG_LABELS,
  configuration,
  updateConfiguration,
  type Configuration,
  type Definition,
} from './api'
import styles from './platform-settings.module.css'

const GENERAL_KEYS = [
  'platform_name',
  'default_theme',
  'default_locale',
  'default_density',
] as const
const SECURITY_KEYS = ['login_attempts'] as const

const LOCALE_LABELS: Record<string, string> = {
  'zh-CN': '简体中文',
  'en-US': 'English',
}

const DENSITY_LABELS: Record<string, string> = {
  auto: '跟随设备',
  compact: '紧凑',
  standard: '标准',
  comfortable: '舒适',
}

export function GeneralConfigSection() {
  return (
    <ConfigSection
      title="系统参数"
      description="平台名称与默认主题、语言、密度；仅后端白名单字段可写。"
      keys={GENERAL_KEYS}
    />
  )
}

export function SecurityConfigSection() {
  return (
    <ConfigSection
      title="认证与安全"
      description="当前后端仅提供登录失败阈值；安全变更需要二次确认。"
      keys={SECURITY_KEYS}
      security
    />
  )
}

function ConfigSection({
  title,
  description,
  keys,
  security = false,
}: {
  title: string
  description: string
  keys: readonly string[]
  security?: boolean
}) {
  const config = useApiResource(`platform-config:${title}`, configuration)

  if (config.status === 'loading') {
    return (
      <Surface className={styles.panel}>
        <Skeleton lines={6} />
      </Surface>
    )
  }
  if (config.status === 'error') {
    return (
      <Surface className={styles.panel}>
        <ErrorState
          title={`${title}加载失败`}
          description={config.error.message}
          onRetry={config.reload}
        />
      </Surface>
    )
  }
  if (!config.data) {
    return <ErrorState title="配置不可用" description="服务未返回完整配置。" />
  }

  return (
    <ConfigForm
      key={config.data.version}
      title={title}
      description={description}
      keys={keys}
      security={security}
      data={config.data}
      onSaved={config.reload}
    />
  )
}

function ConfigForm({
  title,
  description,
  keys,
  security,
  data,
  onSaved,
}: {
  title: string
  description: string
  keys: readonly string[]
  security: boolean
  data: Configuration
  onSaved: () => void
}) {
  const { state } = useAuth()
  const { toast } = useToast()
  const user = state.status === 'authenticated' ? state.user : null
  const canUpdate = hasPermission(user, 'config:update')
  const [draft, setDraft] = useState<Record<string, string | number>>(() => {
    const initial: Record<string, string | number> = {}
    for (const key of keys) {
      const value = data.values[key]
      if (value !== undefined) initial[key] = value
    }
    return initial
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const definitions = data.definitions
  const version = data.version
  const values = data.values
  const hasChanges = keys.some((key) => draft[key] !== values[key])
  useUnsavedChanges(hasChanges)

  function changes(): Record<string, string | number> {
    const result: Record<string, string | number> = {}
    for (const key of keys) {
      if (draft[key] !== values[key]) result[key] = draft[key] ?? ''
    }
    return result
  }

  async function save(confirmSecurity = false) {
    if (saving) return
    const changed = changes()
    if (Object.keys(changed).length === 0) {
      toast({ tone: 'info', title: '没有待保存的修改' })
      return
    }
    setSaving(true)
    setError(null)
    try {
      await updateConfiguration(version, changed, confirmSecurity)
      setConfirm(false)
      onSaved()
      toast({ tone: 'success', title: '系统配置已保存' })
    } catch (caught) {
      const message = isApiError(caught)
        ? caught.status === 409
          ? '配置已被其他人更新，请刷新后重新修改。'
          : caught.status === 422
            ? '字段不符合后端约束，或安全变更缺少确认。'
            : caught.message
        : '系统配置保存失败。'
      setError(message)
      setConfirm(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={styles.stack}>
      <Surface className={styles.panel}>
        <PageSection title={title} description={description}>
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault()
              if (security) setConfirm(true)
              else void save()
            }}
          >
            <div className={styles.formGrid}>
              {keys.map((key) => (
                <ConfigField
                  key={key}
                  name={key}
                  definition={definitions[key]}
                  value={draft[key] ?? values[key] ?? ''}
                  disabled={!canUpdate || saving}
                  onChange={(value) =>
                    setDraft((current) => ({ ...current, [key]: value }))
                  }
                />
              ))}
            </div>
            {!canUpdate ? (
              <Alert
                tone="info"
                title="只读配置"
                description="当前账号可以查看配置，但没有 config:update 权限。"
              />
            ) : null}
            {error ? (
              <Alert tone="danger" title="配置未保存" description={error} />
            ) : null}
            {canUpdate ? (
              <div className={styles.actions}>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setError(null)
                    setDraft(() => {
                      const reset: Record<string, string | number> = {}
                      for (const key of keys) {
                        const value = values[key]
                        if (value !== undefined) reset[key] = value
                      }
                      return reset
                    })
                  }}
                  disabled={saving}
                >
                  取消修改
                </Button>
                <Button type="submit" loading={saving}>
                  保存修改
                </Button>
              </div>
            ) : null}
          </form>
        </PageSection>
      </Surface>
      <p className={styles.muted}>
        配置版本 {version}。保存使用后端版本号防覆盖；冲突返回 409。
      </p>
      <ConfirmDialog
        open={confirm}
        title="确认安全配置变更"
        description="将修改登录失败阈值。该配置影响所有账号的登录安全策略，确认继续？"
        confirmLabel="确认保存"
        tone="default"
        loading={saving}
        onClose={() => {
          if (!saving) setConfirm(false)
        }}
        onConfirm={() => void save(true)}
      />
    </div>
  )
}

function ConfigField({
  name,
  definition,
  value,
  disabled,
  onChange,
}: {
  name: string
  definition?: Definition
  value: string | number
  disabled: boolean
  onChange: (value: string | number) => void
}) {
  const label = CONFIG_LABELS[name] ?? name
  if (!definition) {
    return (
      <FormField id={`config-${name}`} label={label}>
        <Input value={String(value)} disabled readOnly />
      </FormField>
    )
  }
  if (definition.kind === 'choice') {
    return (
      <FormField id={`config-${name}`} label={label}>
        <select
          id={`config-${name}`}
          className={styles.select}
          value={String(value)}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {definition.choices.map((choice) => (
            <option key={choice} value={choice}>
              {choiceLabel(name, choice)}
            </option>
          ))}
        </select>
      </FormField>
    )
  }
  return (
    <FormField
      id={`config-${name}`}
      label={label}
      hint={
        definition.kind === 'integer'
          ? `取值范围 ${definition.min_value ?? '—'}–${definition.max_value ?? '—'}`
          : definition.max_length
            ? `最多 ${definition.max_length} 个字符`
            : undefined
      }
    >
      <Input
        id={`config-${name}`}
        type={definition.kind === 'integer' ? 'number' : 'text'}
        min={definition.min_value ?? undefined}
        max={definition.max_value ?? undefined}
        maxLength={definition.max_length ?? undefined}
        value={String(value)}
        disabled={disabled}
        onChange={(event) =>
          onChange(
            definition.kind === 'integer'
              ? Number(event.target.value)
              : event.target.value,
          )
        }
      />
    </FormField>
  )
}

function choiceLabel(name: string, value: string): string {
  if (name === 'default_locale') return LOCALE_LABELS[value] ?? value
  if (name === 'default_density') return DENSITY_LABELS[value] ?? value
  if (name === 'default_theme') {
    return value === 'dark' ? '深色' : value === 'light' ? '浅色' : '跟随系统'
  }
  return value
}

export function ConfigurationSummary({
  configuration: value,
}: {
  configuration?: Configuration
}) {
  if (!value) return null
  return <span className={styles.muted}>版本 {value.version}</span>
}
