import { useState } from 'react'
import { Link } from 'react-router-dom'

import {
  Alert,
  Button,
  ConfirmDialog,
  ErrorState,
  FormField,
  Input,
  Skeleton,
  Surface,
  useToast,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError } from '@/shared/api'
import { usePlatformConfig } from '@/shared/config/platform-config'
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
  auto: '自动（标准）',
  compact: '紧凑',
  standard: '标准',
  comfortable: '舒适',
}

export function GeneralConfigSection() {
  return <ConfigSection title="平台默认值" keys={GENERAL_KEYS} />
}

export function SecurityConfigSection() {
  return <ConfigSection title="登录保护" keys={SECURITY_KEYS} security />
}

function ConfigSection({
  title,
  keys,
  security = false,
}: {
  title: string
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
      keys={keys}
      security={security}
      data={config.data}
      onSaved={config.reload}
    />
  )
}

function ConfigForm({
  title,
  keys,
  security,
  data,
  onSaved,
}: {
  title: string
  keys: readonly string[]
  security: boolean
  data: Configuration
  onSaved: () => void
}) {
  const { state } = useAuth()
  const { toast } = useToast()
  const platformConfig = usePlatformConfig()
  const user = state.status === 'authenticated' ? state.user : null
  const canUpdate =
    hasPermission(user, 'config:update') && Boolean(user?.is_admin)
  const canReadAudit = hasPermission(user, 'audit:read')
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
      platformConfig.reload()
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

  const changedKeys = keys.filter((key) => draft[key] !== values[key])
  const changed = changes()
  const changeSummary = changedKeys
    .map(
      (key) =>
        `${CONFIG_LABELS[key] ?? key}：${formatValue(key, values[key])} → ${formatValue(
          key,
          changed[key],
        )}`,
    )
    .join('；')

  return (
    <>
      <div className={styles.configLayout}>
        <Surface className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h2>{title}</h2>
              <span className={styles.panelMeta}>
                {security
                  ? '高影响配置，保存前需确认'
                  : '白名单配置，保存后立即生效'}
              </span>
            </div>
          </div>
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault()
              if (Object.keys(changed).length === 0) {
                toast({ tone: 'info', title: '没有待保存的修改' })
                return
              }
              setConfirm(true)
            }}
          >
            <div className={styles.panelBody}>
              <div className={styles.formSectionTitle}>
                <h3>{security ? '密码与登录' : '基本参数'}</h3>
              </div>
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
              {hasChanges ? (
                <div className={styles.diffBox}>
                  <h3>待保存变更</h3>
                  {changedKeys.map((key) => (
                    <div className={styles.diffRow} key={key}>
                      <span>{CONFIG_LABELS[key] ?? key}</span>
                      <span className={styles.diffOld}>
                        {formatValue(key, values[key])}
                      </span>
                      <span aria-hidden="true">→</span>
                      <strong className={styles.diffNew}>
                        {formatValue(key, changed[key])}
                      </strong>
                    </div>
                  ))}
                </div>
              ) : null}
              {!canUpdate ? (
                <Alert
                  tone="info"
                  title="只读配置"
                  description={
                    hasPermission(user, 'config:update')
                      ? '配置写入仅限超级管理员；当前账号可以查看但不能保存。'
                      : '当前账号可以查看配置，但没有 config:update 权限。'
                  }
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
                    重置
                  </Button>
                  <Button type="submit" loading={saving} disabled={!hasChanges}>
                    保存修改
                  </Button>
                </div>
              ) : null}
            </div>
          </form>
        </Surface>

        <aside className={styles.sidePanel}>
          <Surface variant="subtle" className={styles.sideCard}>
            <h3>配置状态</h3>
            <dl>
              <div>
                <dt>配置版本</dt>
                <dd>{version}</dd>
              </div>
              <div>
                <dt>可编辑字段</dt>
                <dd>{keys.length}</dd>
              </div>
              <div>
                <dt>生效方式</dt>
                <dd>保存后立即生效</dd>
              </div>
            </dl>
          </Surface>
          <Surface variant="subtle" className={styles.sideCard}>
            <h3>相关入口</h3>
            <div className={styles.sideLinks}>
              {canReadAudit ? (
                <Link className={styles.inlineLink} to="/app/platform/audit">
                  审计日志
                </Link>
              ) : null}
              <Link
                className={styles.inlineLink}
                to={
                  security ? '/app/platform/general' : '/app/platform/security'
                }
              >
                {security ? '系统参数' : '认证与安全'}
              </Link>
            </div>
          </Surface>
        </aside>
      </div>

      <ConfirmDialog
        open={confirm}
        title={security ? '确认安全配置变更' : '确认保存系统配置'}
        description={
          security
            ? `${changeSummary}。该变更影响所有账号的登录安全策略，确认继续？`
            : `${changeSummary}。保存后立即生效。`
        }
        confirmLabel="确认保存"
        tone="default"
        loading={saving}
        onClose={() => {
          if (!saving) setConfirm(false)
        }}
        onConfirm={() => void save(security)}
      />
    </>
  )
}

function formatValue(key: string, value: string | number | undefined): string {
  if (value === undefined || value === '') return '—'
  if (
    key === 'default_theme' ||
    key === 'default_locale' ||
    key === 'default_density'
  ) {
    return choiceLabel(key, String(value))
  }
  return String(value)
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
      <FormField
        id={`config-${name}`}
        label={label}
        hint={
          name === 'default_locale'
            ? '当前仅提供简体中文界面；English 资源未接入。'
            : undefined
        }
      >
        <select
          id={`config-${name}`}
          className={styles.select}
          value={String(value)}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {definition.choices.map((choice) => (
            <option
              key={choice}
              value={choice}
              disabled={name === 'default_locale' && choice === 'en-US'}
            >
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
  if (name === 'default_locale') {
    if (value === 'en-US') return 'English（界面未接入）'
    return LOCALE_LABELS[value] ?? value
  }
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
