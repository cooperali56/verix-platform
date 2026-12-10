import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  LockKeyhole,
  Plus,
  RefreshCw,
  Save,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import {
  Button,
  EmptyState,
  ErrorState,
  Icon,
  Skeleton,
  StatusBadge,
  useToast,
} from '@/design-system'
import { hasPermission, type AuthUser } from '@/modules/auth'
import { isApiError, userMessage } from '@/shared/api'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { formatShortTimestamp } from '@/shared/lib/date-time'

import { assetStatus } from '../../labels'
import {
  listAssetVersions,
  saveAssetDraft,
  type AiAsset,
  type AssetVersion,
  type ModelResource,
} from '../builder-api'
import {
  assetIcon,
  assetTypeLabel,
  configChangedKeys,
  parseJsonObject,
  stringifyJson,
} from '../builder-utils'
import styles from '../builder-studio.module.css'

type AssetTab = 'config' | 'files' | 'changes' | 'versions'

export type AssetInspectorProps = {
  projectId: string
  user: AuthUser
  workspaceStatus: string
  workspaceAssetIds: string[]
  assets: AiAsset[]
  assetsLoading: boolean
  assetsError: unknown
  assetsReload: () => void
  selectedAssetId: string | null
  onSelectAsset: (assetId: string) => void
  modelResources: ModelResource[]
  modelsLoading: boolean
  onSaved: () => void
  onDirtyChange: (dirty: boolean) => void
}

export function AssetInspector({
  projectId,
  user,
  workspaceStatus,
  workspaceAssetIds,
  assets,
  assetsLoading,
  assetsError,
  assetsReload,
  selectedAssetId,
  onSelectAsset,
  modelResources,
  modelsLoading,
  onSaved,
  onDirtyChange,
}: AssetInspectorProps) {
  const canRead = hasPermission(user, 'ai:asset:read')
  const canWrite = hasPermission(user, 'ai:asset:write')
  const allAssets = useMemo(
    () =>
      workspaceAssetIds
        .map((assetId) => assets.find((asset) => asset.id === assetId))
        .filter((asset): asset is AiAsset => Boolean(asset)),
    [assets, workspaceAssetIds],
  )
  const selectedAsset =
    allAssets.find((asset) => asset.id === selectedAssetId) ?? null
  const [reloadNonce, setReloadNonce] = useState(0)

  const referencedBy = useMemo(() => {
    if (!selectedAsset) return []
    return allAssets.filter((asset) => {
      if (asset.id === selectedAsset.id) return false
      const config = (asset.config ?? {}) as Record<string, unknown>
      const refs = [
        ...((config.skills as Array<{ asset_id?: string }> | undefined) ?? []),
        ...((config.tools as Array<{ asset_id?: string }> | undefined) ?? []),
      ]
      return refs.some((ref) => ref?.asset_id === selectedAsset.id)
    })
  }, [allAssets, selectedAsset])

  if (!canRead) {
    return (
      <aside className={styles.inspector} aria-label="资产工作集">
        <EmptyState
          icon={LockKeyhole}
          title="无权限查看资产"
          description="当前账号缺少 ai:asset:read。资产工作集不会以空数据代替权限不足。"
        />
      </aside>
    )
  }

  if (assetsLoading && assets.length === 0) {
    return (
      <aside className={styles.inspector} aria-label="资产工作集">
        <div
          className={styles.inspectorLoading}
          role="status"
          aria-label="正在加载资产"
        >
          <Skeleton variant="rect" height={44} />
          <Skeleton variant="rect" height={44} />
          <Skeleton variant="rect" height={180} />
        </div>
      </aside>
    )
  }

  if (assetsError && assets.length === 0) {
    const forbidden = isApiError(assetsError) && assetsError.status === 403
    return (
      <aside className={styles.inspector} aria-label="资产工作集">
        <EmptyState
          icon={Boxes}
          title={forbidden ? '无权限查看资产工作集' : '资产工作集加载失败'}
          description={
            forbidden
              ? '服务端拒绝了 ai:asset:read 请求。'
              : '对话与工作空间仍可用，可重试资产列表。'
          }
          action={
            forbidden ? undefined : (
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={RefreshCw}
                onClick={assetsReload}
              >
                重试
              </Button>
            )
          }
        />
      </aside>
    )
  }

  return (
    <aside className={styles.inspector} aria-label="资产工作集">
      <header className={styles.inspectorHead}>
        <div>
          <h2>
            资产工作集 <span>{allAssets.length}</span>
          </h2>
          <p>工作集引用与正式版本分开显示</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={Plus}
          disabled
          title="后端未提供把现有资产加入工作集的公开接口；请通过 Builder 工具创建。"
        >
          添加
        </Button>
      </header>

      <div className={styles.assetList} role="group" aria-label="工作集资产">
        {allAssets.length === 0 ? (
          <div className={styles.assetEmpty}>
            <EmptyState
              size="compact"
              icon={Boxes}
              title="工作集为空"
              description="后端未提供手动加入工作集的接口；资产由 Builder 受控工具在真实构建中创建或更新。"
            />
          </div>
        ) : (
          allAssets.map((asset) => {
            const status = assetStatus(asset)
            const AssetIcon = assetIcon(asset.type)
            return (
              <button
                key={asset.id}
                type="button"
                className={styles.assetRow}
                data-active={asset.id === selectedAsset?.id || undefined}
                onClick={() => onSelectAsset(asset.id)}
                aria-pressed={asset.id === selectedAsset?.id}
              >
                <span className={styles.assetIcon} aria-hidden="true">
                  <Icon icon={AssetIcon} size="sm" />
                </span>
                <span className={styles.assetCopy}>
                  <strong>{asset.name}</strong>
                  <small>
                    {assetTypeLabel(asset.type)} · {asset.business_number}
                  </small>
                </span>
                <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
              </button>
            )
          })
        )}
      </div>

      {selectedAsset ? (
        <AssetEditor
          key={`${selectedAsset.id}:${reloadNonce}`}
          projectId={projectId}
          asset={selectedAsset}
          canWrite={canWrite}
          workspaceStatus={workspaceStatus}
          referencedBy={referencedBy}
          modelResources={modelResources}
          modelsLoading={modelsLoading}
          onSaved={onSaved}
          onReload={() => {
            setReloadNonce((current) => current + 1)
            assetsReload()
          }}
          onDirtyChange={onDirtyChange}
        />
      ) : (
        <div className={styles.editorEmpty}>
          <EmptyState
            size="compact"
            icon={Boxes}
            title="尚未选择资产"
            description="工作集出现资产后，可在此查看并编辑后端支持的草稿字段。"
          />
        </div>
      )}
    </aside>
  )
}

function AssetEditor({
  projectId,
  asset,
  canWrite,
  workspaceStatus,
  referencedBy,
  modelResources,
  modelsLoading,
  onSaved,
  onReload,
  onDirtyChange,
}: {
  projectId: string
  asset: AiAsset
  canWrite: boolean
  workspaceStatus: string
  referencedBy: AiAsset[]
  modelResources: ModelResource[]
  modelsLoading: boolean
  onSaved: () => void
  onReload: () => void
  onDirtyChange: (dirty: boolean) => void
}) {
  const { toast } = useToast()
  const [tab, setTab] = useState<AssetTab>('config')
  const [draft, setDraft] = useState<Record<string, unknown>>(() => ({
    ...(asset.config ?? {}),
  }))
  const [jsonFields, setJsonFields] = useState<Record<string, string>>(() => ({
    output_schema: stringifyJson(asset.config?.output_schema),
    input_schema: stringifyJson(asset.config?.input_schema),
    steps: stringifyJson(asset.config?.steps),
    variables: stringifyJson(asset.config?.variables),
  }))
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [conflict, setConflict] = useState<string | null>(null)
  const [versionFloor, setVersionFloor] = useState<number | null>(null)

  const versions = useApiResource(
    `builder-asset-versions:${projectId}:${asset.id}`,
    (signal) => listAssetVersions(projectId, asset.id, signal),
    true,
  )

  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  const baselineVersion = versionFloor ?? versions.data?.[0]?.version ?? null
  const publishedVersion = versions.data?.find(
    (version) => version.stage === 'published',
  )
  const archived = workspaceStatus !== 'active'
  const editable = canWrite && !archived
  const changedKeys = configChangedKeys(asset.config ?? {}, draft)

  function changeField(key: string, value: unknown) {
    setDraft((current) => ({ ...current, [key]: value }))
    setDirty(true)
    setSaveError(null)
  }

  function changeJson(key: string, value: string) {
    setJsonFields((current) => ({ ...current, [key]: value }))
    setDirty(true)
    setSaveError(null)
  }

  async function save() {
    if (!editable || saving) return
    setSaving(true)
    setSaveError(null)
    setConflict(null)
    try {
      const latest = await listAssetVersions(
        projectId,
        asset.id,
        new AbortController().signal,
      )
      const latestVersion = latest[0]?.version ?? 0
      if (baselineVersion !== null && latestVersion !== baselineVersion) {
        setConflict(
          `加载时为 v${baselineVersion}，服务端当前为 v${latestVersion}。本地输入已保留；请重新加载比较后再保存。`,
        )
        return
      }

      const next = { ...draft }
      const type = asset.type
      if (type === 'agent') {
        const schema = jsonFields.output_schema?.trim()
        if (schema) next.output_schema = parseJsonObject(schema, '输出 Schema')
        else delete next.output_schema
      } else if (type === 'prompt') {
        const variables = jsonFields.variables?.trim()
        const schema = jsonFields.output_schema?.trim()
        if (variables) next.variables = parseJsonObject(variables, '变量定义')
        else delete next.variables
        if (schema) next.output_schema = parseJsonObject(schema, '输出 Schema')
        else delete next.output_schema
      } else if (type === 'workflow') {
        const steps = jsonFields.steps?.trim()
        const inputSchema = jsonFields.input_schema?.trim()
        const outputSchema = jsonFields.output_schema?.trim()
        if (steps) next.steps = parseJsonObject(steps, '步骤')
        else delete next.steps
        if (inputSchema)
          next.input_schema = parseJsonObject(inputSchema, '输入 Schema')
        else delete next.input_schema
        if (outputSchema)
          next.output_schema = parseJsonObject(outputSchema, '输出 Schema')
        else delete next.output_schema
      }

      const saved = await saveAssetDraft(projectId, asset.id, next)
      setVersionFloor(saved.version)
      setDirty(false)
      versions.reload()
      onSaved()
      toast({
        tone: 'success',
        title: '草稿已保存',
        description: `新修订 v${saved.version} 已持久化；正式版本未被修改。`,
      })
    } catch (caught) {
      if (caught instanceof Error && !isApiError(caught)) {
        setSaveError(caught.message)
      } else {
        setSaveError(userMessage(caught, '草稿保存失败，请稍后重试。'))
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className={styles.inspectorTitle}>
        <div>
          <h3>{asset.name}</h3>
          <p>
            {assetTypeLabel(asset.type)} · {asset.business_number}
            {publishedVersion
              ? ` · 正式 v${publishedVersion.version}`
              : ' · 无正式版本'}
          </p>
        </div>
        <StatusBadge tone={assetStatus(asset).tone}>
          {assetStatus(asset).label}
        </StatusBadge>
      </div>

      {referencedBy.length > 0 ? (
        <p className={styles.referenceNotice}>
          <Icon icon={LockKeyhole} size="sm" />被{' '}
          {referencedBy.map((item) => item.name).join('、')}{' '}
          引用；正式发布快照会锁定已发布版本。
        </p>
      ) : null}

      <div
        className={styles.inspectorTabs}
        role="group"
        aria-label="资产详情分类"
      >
        {(
          [
            ['config', '配置'],
            ['files', '文件'],
            ['changes', '变更'],
            ['versions', '版本'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={styles.inspectorTab}
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={styles.editorScroll}>
        {tab === 'config' ? (
          <>
            <div className={styles.field}>
              <span className={styles.fieldLabel}>资产名称</span>
              <div className={styles.readonlyValue}>{asset.name}</div>
              <p className={styles.fieldHint}>
                资产重命名接口未提供，此处只读。
              </p>
            </div>
            <AssetConfigFields
              asset={asset}
              draft={draft}
              jsonFields={jsonFields}
              editable={editable}
              modelResources={modelResources}
              modelsLoading={modelsLoading}
              onChangeField={changeField}
              onChangeJson={changeJson}
            />
            {conflict ? (
              <div className={styles.inlineAlert} role="alert">
                <Icon icon={AlertTriangle} size="sm" />
                <div>
                  <strong>草稿版本冲突</strong>
                  <p>{conflict}</p>
                  <Button variant="secondary" size="sm" onClick={onReload}>
                    重新加载服务器版本
                  </Button>
                </div>
              </div>
            ) : null}
            {saveError ? (
              <p className={styles.inlineError} role="alert">
                {saveError}
              </p>
            ) : null}
          </>
        ) : tab === 'files' ? (
          <AssetFiles asset={asset} />
        ) : tab === 'changes' ? (
          <AssetChanges
            dirty={dirty}
            changedKeys={changedKeys}
            draft={draft}
            base={asset.config ?? {}}
          />
        ) : (
          <AssetVersions
            versions={versions.data}
            loading={versions.status === 'loading'}
            error={versions.error}
            onRetry={versions.reload}
          />
        )}
      </div>

      <footer className={styles.editorFooter}>
        <div>
          <span className={styles.saveHint}>
            {archived
              ? '已归档工作空间只读'
              : !canWrite
                ? '缺少 ai:asset:write，字段只读'
                : dirty
                  ? '有未保存修改'
                  : '草稿修订受控'}
          </span>
          <span className={styles.saveMeta}>
            {baselineVersion !== null
              ? `基于 v${baselineVersion}`
              : '版本待加载'}
            {' · 保存前比对版本'}
          </span>
        </div>
        <div className={styles.editorActions}>
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={CheckCircle2}
            disabled
            title="草稿调试需要已发布 Capability；当前后端未提供草稿调试接口。"
          >
            调试
          </Button>
          <Button
            size="sm"
            leadingIcon={Save}
            loading={saving}
            disabled={!editable || !dirty}
            onClick={() => void save()}
          >
            保存草稿
          </Button>
        </div>
      </footer>
    </>
  )
}

function AssetConfigFields({
  asset,
  draft,
  jsonFields,
  editable,
  modelResources,
  modelsLoading,
  onChangeField,
  onChangeJson,
}: {
  asset: AiAsset
  draft: Record<string, unknown>
  jsonFields: Record<string, string>
  editable: boolean
  modelResources: ModelResource[]
  modelsLoading: boolean
  onChangeField: (key: string, value: unknown) => void
  onChangeJson: (key: string, value: string) => void
}) {
  const type = asset.type
  const instructions = String(draft.instructions ?? '')
  const template = String(draft.template ?? '')
  const modelResourceId = String(draft.model_resource_id ?? '')
  const dependencies = Array.isArray((asset.config ?? {}).skills)
    ? ((asset.config ?? {}).skills as Array<{ asset_id?: string }>)
    : []
  const tools = Array.isArray((asset.config ?? {}).tools)
    ? ((asset.config ?? {}).tools as Array<{ asset_id?: string }>)
    : []

  if (type === 'agent') {
    return (
      <>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Agent 指令（必填）</span>
          <textarea
            className={styles.textarea}
            value={instructions}
            onChange={(event) =>
              onChangeField('instructions', event.target.value)
            }
            rows={7}
            disabled={!editable}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>目标 Agent 模型资源</span>
          <select
            className={styles.select}
            value={modelResourceId}
            onChange={(event) =>
              onChangeField('model_resource_id', event.target.value || null)
            }
            disabled={!editable || modelsLoading}
          >
            <option value="">未绑定模型资源</option>
            {modelResources.map((resource) => (
              <option key={resource.id} value={resource.id}>
                {resource.name} · {String(resource.config?.model ?? '模型未知')}
              </option>
            ))}
            {modelResourceId &&
            !modelResources.some(
              (resource) => resource.id === modelResourceId,
            ) ? (
              <option value={modelResourceId}>当前绑定（未在可读列表）</option>
            ) : null}
          </select>
          <span className={styles.fieldHint}>
            Builder 自身模型由平台配置，不能在此切换；这里只配置目标 Agent。
          </span>
        </label>
        <div className={styles.field}>
          <span className={styles.fieldLabel}>依赖引用（只读）</span>
          {[...dependencies, ...tools].length === 0 ? (
            <div className={styles.notice}>
              当前 Agent 配置没有 Skill/Tool 依赖引用。
            </div>
          ) : (
            <div className={styles.refList}>
              {[...dependencies, ...tools].map((ref, index) => (
                <div key={`${ref.asset_id ?? index}`} className={styles.refRow}>
                  <Icon icon={Boxes} size="sm" />
                  <span>{ref.asset_id ?? '未提供 asset_id'}</span>
                  <span className={styles.refTag}>正式发布时锁定</span>
                </div>
              ))}
            </div>
          )}
          <span className={styles.fieldHint}>
            依赖编辑需要资产选择器与 Page 05 正式编辑器；本页不伪造版本选择。
          </span>
        </div>
        <JsonField
          label="输出 Schema（JSON 对象）"
          value={jsonFields.output_schema ?? ''}
          editable={editable}
          onChange={(value) => onChangeJson('output_schema', value)}
        />
      </>
    )
  }

  if (type === 'prompt') {
    return (
      <>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Prompt 模板（必填）</span>
          <textarea
            className={styles.textarea}
            value={template}
            onChange={(event) => onChangeField('template', event.target.value)}
            rows={7}
            disabled={!editable}
          />
        </label>
        <JsonField
          label="变量定义（JSON 对象）"
          value={jsonFields.variables ?? ''}
          editable={editable}
          onChange={(value) => onChangeJson('variables', value)}
        />
        <JsonField
          label="输出 Schema（JSON 对象）"
          value={jsonFields.output_schema ?? ''}
          editable={editable}
          onChange={(value) => onChangeJson('output_schema', value)}
        />
      </>
    )
  }

  if (type === 'workflow') {
    return (
      <>
        <JsonField
          label="步骤（JSON 对象）"
          value={jsonFields.steps ?? ''}
          editable={editable}
          onChange={(value) => onChangeJson('steps', value)}
        />
        <JsonField
          label="输入 Schema（JSON 对象）"
          value={jsonFields.input_schema ?? ''}
          editable={editable}
          onChange={(value) => onChangeJson('input_schema', value)}
        />
        <JsonField
          label="输出 Schema（JSON 对象）"
          value={jsonFields.output_schema ?? ''}
          editable={editable}
          onChange={(value) => onChangeJson('output_schema', value)}
        />
      </>
    )
  }

  if (type === 'skill') {
    return (
      <>
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Skill 指令</span>
          <textarea
            className={styles.textarea}
            value={instructions}
            onChange={(event) =>
              onChangeField('instructions', event.target.value)
            }
            rows={8}
            disabled={!editable}
          />
        </label>
        <div className={styles.notice}>
          references / scripts 仅查看；脚本不会执行。完整 Skill 文件编辑器待
          Page 05。
        </div>
      </>
    )
  }

  return (
    <div className={styles.notice}>
      {assetTypeLabel(type)} 的专用编辑器尚未交付（Page 05）。当前配置以只读
      JSON 展示，避免 伪造不存在的高风险字段。
      <pre className={styles.codeBlock}>{stringifyJson(asset.config)}</pre>
    </div>
  )
}

function JsonField({
  label,
  value,
  editable,
  onChange,
}: {
  label: string
  value: string
  editable: boolean
  onChange: (value: string) => void
}) {
  return (
    <label className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      <textarea
        className={styles.codeArea}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={6}
        spellCheck={false}
        disabled={!editable}
      />
      <span className={styles.fieldHint}>
        客户端仅做 JSON 对象校验；最终以服务端配置校验为准。
      </span>
    </label>
  )
}

function AssetFiles({ asset }: { asset: AiAsset }) {
  const config = (asset.config ?? {}) as Record<string, unknown>
  const references = (config.references ?? {}) as Record<string, unknown>
  const scripts = (config.scripts ?? {}) as Record<string, unknown>
  if (asset.type !== 'skill') {
    return <div className={styles.notice}>该资产类型没有标准文件包。</div>
  }
  const skillMd = [
    '---',
    `name: ${asset.name}`,
    `description: ${asset.description ?? ''}`,
    '---',
    '',
    String(config.instructions ?? ''),
  ].join('\n')
  return (
    <div className={styles.fileStack}>
      <div className={styles.field}>
        <span className={styles.fieldLabel}>SKILL.md 预览（只读）</span>
        <pre className={styles.codeBlock}>{skillMd}</pre>
      </div>
      {Object.entries(references).length === 0 ? null : (
        <div className={styles.field}>
          <span className={styles.fieldLabel}>references</span>
          {Object.entries(references).map(([name, content]) => (
            <details key={name} className={styles.fileBlock}>
              <summary>{name}</summary>
              <pre className={styles.codeBlock}>{String(content)}</pre>
            </details>
          ))}
        </div>
      )}
      {Object.entries(scripts).length === 0 ? null : (
        <div className={styles.field}>
          <span className={styles.fieldLabel}>
            scripts（仅保存/查看，不执行）
          </span>
          {Object.entries(scripts).map(([name, content]) => (
            <details key={name} className={styles.fileBlock}>
              <summary>{name}</summary>
              <pre className={styles.codeBlock}>{String(content)}</pre>
            </details>
          ))}
        </div>
      )}
      <div className={styles.notice}>
        文件内容来自真实资产配置；本页不提供任意路径、命令或脚本执行入口。
      </div>
    </div>
  )
}

function AssetChanges({
  dirty,
  changedKeys,
  draft,
  base,
}: {
  dirty: boolean
  changedKeys: string[]
  draft: Record<string, unknown>
  base: Record<string, unknown>
}) {
  if (!dirty) {
    return (
      <div className={styles.notice}>
        当前没有本地未保存修改。后端未提供持久草稿 diff
        接口，本页不伪造差异或回滚。
      </div>
    )
  }
  return (
    <div className={styles.changeStack}>
      <div className={styles.notice}>
        本地编辑会话对比；尚未保存，服务端版本未改变。后端未提供持久 diff 接口。
      </div>
      {changedKeys.length === 0 ? (
        <div className={styles.notice}>
          字段尚未变化，或仅修改了 JSON 文本。
        </div>
      ) : (
        changedKeys.map((key) => (
          <div key={key} className={styles.changeRow}>
            <strong>{key}</strong>
            <div>
              <span className={styles.changeOld}>
                {String(base[key] ?? '—')}
              </span>
              <span className={styles.changeArrow}>→</span>
              <span className={styles.changeNew}>
                {String(draft[key] ?? '—')}
              </span>
            </div>
          </div>
        ))
      )}
    </div>
  )
}

function AssetVersions({
  versions,
  loading,
  error,
  onRetry,
}: {
  versions: AssetVersion[] | undefined
  loading: boolean
  error: unknown
  onRetry: () => void
}) {
  if (loading && !versions) {
    return <Skeleton variant="rect" height={120} />
  }
  if (error && !versions) {
    return (
      <ErrorState
        title="版本加载失败"
        description="无法读取真实版本列表，不能用当前配置冒充版本历史。"
        onRetry={onRetry}
      />
    )
  }
  if (!versions || versions.length === 0) {
    return <div className={styles.notice}>尚无版本记录。</div>
  }
  return (
    <div className={styles.versionList}>
      {versions.map((version) => (
        <div key={version.id} className={styles.versionRow}>
          <span className={styles.versionNumber}>v{version.version}</span>
          <span>
            <StatusBadge
              tone={version.stage === 'published' ? 'success' : 'warning'}
            >
              {version.stage === 'published' ? '正式版本' : '草稿'}
            </StatusBadge>
            <small>{formatShortTimestamp(version.created_at)}</small>
          </span>
          <span className={styles.versionNotes}>
            {version.notes || '无说明'}
          </span>
        </div>
      ))}
    </div>
  )
}
