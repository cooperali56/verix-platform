import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Layers,
  Pencil,
  Plus,
  Sparkles,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'

import {
  Alert,
  Button,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorState,
  Icon,
  Skeleton,
  StatusBadge,
  StatusPage,
  useToast,
} from '@/design-system'
import { hasPermission, type AuthUser } from '@/modules/auth'
import {
  useApiResource,
  type ApiResource,
} from '@/shared/hooks/use-api-resource'
import { useDocumentTitle } from '@/shared/lib/use-document-title'
import { formatShortTimestamp } from '@/shared/lib/date-time'

import { runStatus, workspaceStatus } from '../labels'
import type { AiProject } from '../api'
import { useAiProject } from '../use-ai-project'
import {
  clearActiveBuilderRun,
  persistActiveBuilderRun,
  readActiveBuilderRun,
} from './active-run-storage'
import {
  cancelBuilderRun,
  getBuilderRun,
  getBuilderWorkspace,
  listAssets,
  listBuilderWorkspaces,
  listModelResources,
  submitBuilderMessage,
  updateBuilderWorkspace,
  type BuilderRunAccepted,
  type BuilderWorkspace,
} from './builder-api'
import styles from './builder-studio.module.css'
import { AssetInspector } from './components/asset-inspector'
import { ProjectPicker } from './components/project-picker'
import { StudioConversation } from './components/studio-conversation'
import { StudioDebugConsole } from './components/studio-debug-console'
import { StudioPlanDrawer } from './components/studio-plan-drawer'
import { useRunStream } from './use-run-stream'

type StudioMode = 'build' | 'edit' | 'debug'
type MobilePane = 'conversation' | 'inspector'

type ConfirmState = {
  title: string
  description: string
  confirmLabel: string
  tone?: 'default' | 'danger'
  onConfirm: () => void
}

const TERMINAL = new Set(['succeeded', 'failed', 'cancelled', 'timed_out'])

export function BuilderStudioPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const { user, projects, projectList, project, selectProject } = useAiProject()
  const navigate = useNavigate()

  if (!user) return null

  if (projects.status === 'loading' && !projects.data) {
    return (
      <div className={styles.studioPage}>
        <Skeleton variant="rect" height={420} />
      </div>
    )
  }

  if (projects.status === 'error' && !projects.data) {
    return (
      <div className={styles.studioPage}>
        <ErrorState
          title="项目上下文加载失败"
          description="无法读取当前账号可访问的项目。"
          requestId={projects.error.requestId}
          onRetry={projects.reload}
        />
      </div>
    )
  }

  if (!project) {
    return (
      <div className={styles.studioPage}>
        <EmptyState
          icon={Layers}
          title="没有可用项目"
          description="构建工作空间必须归属于项目。请先创建项目并授予 AI 权限。"
        />
      </div>
    )
  }

  if (!workspaceId) {
    return (
      <div className={styles.studioPage}>
        <StatusPage
          code={404}
          title="工作空间不存在"
          description="URL 未包含有效的工作空间 ID。"
          action={<Link to="/app/ai/workspaces">返回 My Workspaces</Link>}
        />
      </div>
    )
  }

  return (
    <BuilderStudioContent
      key={`${project.id}:${workspaceId}`}
      projectId={project.id}
      workspaceId={workspaceId}
      projectName={project.name}
      projectList={projectList}
      user={user}
      onProjectChange={(nextProjectId) => {
        selectProject(nextProjectId)
        navigate('/app/ai/workspaces')
      }}
    />
  )
}

function BuilderStudioContent({
  projectId,
  workspaceId,
  projectName,
  projectList,
  user,
  onProjectChange,
}: {
  projectId: string
  workspaceId: string
  projectName: string
  projectList: AiProject[]
  user: AuthUser
  onProjectChange: (projectId: string) => void
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const { toast } = useToast()
  const initialIntent =
    (location.state as { initialIntent?: string } | null)?.initialIntent ?? ''
  const [mode, setMode] = useState<StudioMode>('build')
  const [sessionsOpen, setSessionsOpen] = useState(
    () => window.innerWidth >= 1600,
  )
  const [showInspector, setShowInspector] = useState(true)
  const [mobilePane, setMobilePane] = useState<MobilePane>('conversation')
  const [consoleOpen, setConsoleOpen] = useState(false)
  const [prompt, setPrompt] = useState(initialIntent)
  const [lastSent, setLastSent] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null)
  const [assetDirty, setAssetDirty] = useState(false)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)
  const [renameValue, setRenameValue] = useState('')
  const [renameSaving, setRenameSaving] = useState(false)
  const [renameError, setRenameError] = useState<string | null>(null)
  const [activeRun, setActiveRun] = useState<BuilderRunAccepted | null>(null)
  const [resumedRunId] = useState<string | null>(() =>
    readActiveBuilderRun(user.id, workspaceId),
  )

  const detail = useApiResource(
    `builder-workspace:${projectId}:${workspaceId}`,
    (signal) => getBuilderWorkspace(projectId, workspaceId, signal),
    true,
  )
  const canReadAssets = hasPermission(user, 'ai:asset:read')
  const canReadModels = hasPermission(user, 'ai:resource:read')
  const canUseBuilder = hasPermission(user, 'ai:builder:use')
  const assets = useApiResource(
    `builder-assets:${projectId}`,
    (signal) => listAssets(projectId, signal),
    canReadAssets,
  )
  const models = useApiResource(
    `builder-models:${projectId}`,
    (signal) => listModelResources(projectId, signal),
    canReadModels,
  )
  const workspaces = useApiResource(
    `builder-workspace-list:${projectId}`,
    (signal) => listBuilderWorkspaces(projectId, signal),
    canUseBuilder,
  )

  const workspace = detail.data?.workspace
  const workspaceAssetIds = useMemo(
    () => detail.data?.assets.map((item) => item.asset_id) ?? [],
    [detail.data?.assets],
  )
  const allAssets = assets.data ?? []
  const effectiveSelectedAssetId =
    selectedAssetId && workspaceAssetIds.includes(selectedAssetId)
      ? selectedAssetId
      : (workspaceAssetIds[0] ?? null)
  const messages = useMemo(
    () => detail.data?.messages ?? [],
    [detail.data?.messages],
  )
  const plans = detail.data?.plans ?? []
  const builderRunIds = useMemo(
    () =>
      Array.from(
        new Set(
          messages
            .map((message) => message.builder_run_id)
            .filter((value): value is string => Boolean(value)),
        ),
      ),
    [messages],
  )
  const debugRunIds = useMemo(
    () =>
      Array.from(
        new Set(
          messages.flatMap((message) => message.metadata?.debug_runs ?? []),
        ),
      ),
    [messages],
  )
  const consoleBuilderRunIds = useMemo(
    () =>
      Array.from(
        new Set([...(activeRun ? [activeRun.run_id] : []), ...builderRunIds]),
      ),
    [activeRun, builderRunIds],
  )
  const latestBuilderRunId = builderRunIds.at(-1) ?? null
  const latestBuilderRun = useApiResource(
    `builder-latest-run:${projectId}:${latestBuilderRunId ?? 'none'}`,
    (signal) => getBuilderRun(projectId, latestBuilderRunId as string, signal),
    Boolean(latestBuilderRunId),
  )
  const resumedRun = useApiResource(
    `builder-resumed-run:${projectId}:${resumedRunId ?? 'none'}`,
    (signal) => getBuilderRun(projectId, resumedRunId as string, signal),
    Boolean(resumedRunId) && !activeRun,
  )

  const resumedActive: BuilderRunAccepted | null =
    resumedRun.data && !TERMINAL.has(resumedRun.data.status)
      ? {
          run_id: resumedRun.data.run_id,
          business_number: resumedRun.data.business_number,
          workspace_id: resumedRun.data.workspace_id,
          status: resumedRun.data.status,
          task_run_id: resumedRun.data.task_run_id ?? '',
        }
      : null
  const effectiveActive = activeRun ?? resumedActive
  const activeStream = useRunStream({
    projectId,
    runId: effectiveActive?.run_id ?? null,
    enabled: Boolean(effectiveActive),
    onTerminal: (close) => {
      clearActiveBuilderRun(user.id, workspaceId)
      detail.reload()
      assets.reload()
      workspaces.reload()
      latestBuilderRun.reload()
      if (
        (close.status === 'failed' || close.status === 'timed_out') &&
        !prompt.trim() &&
        lastSent
      ) {
        setPrompt(lastSent)
      }
    },
  })

  useEffect(() => {
    if (location.state) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, location.state, navigate])

  useEffect(() => {
    if (!assetDirty) return
    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [assetDirty])

  useDocumentTitle(`${workspace?.name ?? 'Builder Studio'} · AI Hub · VERIX`)

  const handleDirtyChange = useCallback((dirty: boolean) => {
    setAssetDirty(dirty)
  }, [])

  function requestConfirm(next: ConfirmState) {
    setConfirm(next)
  }

  function selectWorkspace(nextId: string) {
    if (nextId === workspaceId) return
    const go = () => {
      setSessionsOpen(false)
      navigate(`/app/ai/workspaces/${nextId}`)
    }
    if (assetDirty) {
      requestConfirm({
        title: '放弃未保存的草稿修改？',
        description:
          '切换工作空间会离开当前草稿编辑；未保存修改不会写入服务器。',
        confirmLabel: '放弃并切换',
        tone: 'danger',
        onConfirm: go,
      })
      return
    }
    go()
  }

  function selectAsset(nextId: string) {
    if (nextId === effectiveSelectedAssetId) {
      setShowInspector(true)
      setMobilePane('inspector')
      return
    }
    const go = () => {
      setSelectedAssetId(nextId)
      setShowInspector(true)
      setMobilePane('inspector')
    }
    if (assetDirty) {
      requestConfirm({
        title: '放弃未保存的草稿修改？',
        description: '切换资产会离开当前编辑；未保存修改不会写入服务器。',
        confirmLabel: '放弃并切换',
        tone: 'danger',
        onConfirm: go,
      })
      return
    }
    go()
  }

  function changeProject(nextProjectId: string) {
    if (nextProjectId === projectId) return
    const go = () => onProjectChange(nextProjectId)
    if (assetDirty) {
      requestConfirm({
        title: '切换项目会清空当前工作空间和未保存草稿',
        description: '旧项目的请求会停止；后端运行不会被取消。',
        confirmLabel: '放弃并切换项目',
        tone: 'danger',
        onConfirm: go,
      })
      return
    }
    go()
  }

  async function sendMessage() {
    if (
      !workspace ||
      !canUseBuilder ||
      workspace.status !== 'active' ||
      sending ||
      !prompt.trim() ||
      (effectiveActive &&
        !TERMINAL.has(activeStream.closeStatus ?? effectiveActive.status))
    ) {
      return
    }
    const message = prompt.trim()
    setSending(true)
    setSendError(null)
    try {
      const accepted = await submitBuilderMessage(
        projectId,
        workspaceId,
        message,
      )
      setActiveRun(accepted)
      setLastSent(message)
      setPrompt('')
      persistActiveBuilderRun(user.id, workspaceId, accepted.run_id)
      detail.reload()
      workspaces.reload()
    } catch (caught) {
      setSendError(
        caught instanceof Error ? caught.message : '发送失败，请稍后重试。',
      )
    } finally {
      setSending(false)
    }
  }

  async function cancelActive() {
    if (!effectiveActive || !workspace) return
    try {
      await cancelBuilderRun(projectId, effectiveActive.run_id)
      setActiveRun((current) =>
        current ? { ...current, status: 'cancel_requested' } : current,
      )
      toast({
        tone: 'info',
        title: '取消请求已提交',
        description: '服务端终态确认前，不会把运行标记为已取消。',
      })
      latestBuilderRun.reload()
    } catch (caught) {
      toast({
        tone: 'danger',
        title: '取消失败',
        description:
          caught instanceof Error ? caught.message : '取消请求失败。',
      })
    }
  }

  function changeMode(next: StudioMode) {
    setMode(next)
    if (next === 'edit') {
      setSessionsOpen(false)
      setShowInspector(true)
      setConsoleOpen(false)
      setMobilePane('inspector')
    } else if (next === 'debug') {
      setSessionsOpen(false)
      setShowInspector(true)
      setConsoleOpen(true)
      setMobilePane('conversation')
    } else {
      setConsoleOpen(false)
      setShowInspector(true)
      setMobilePane('conversation')
    }
  }

  function archiveWorkspace() {
    if (!workspace) return
    if (
      effectiveActive &&
      !TERMINAL.has(activeStream.closeStatus ?? effectiveActive.status)
    ) {
      toast({
        tone: 'warning',
        title: '运行中不能归档',
        description: '请等待 Builder Run 到达终态，或先提交取消请求。',
      })
      return
    }
    requestConfirm({
      title: '归档当前工作空间？',
      description:
        '归档不删除正式资产或历史 Run；当前页面会返回 My Workspaces。',
      confirmLabel: '确认归档',
      tone: 'danger',
      onConfirm: () => {
        setConfirmBusy(true)
        void updateBuilderWorkspace(projectId, workspaceId, { archived: true })
          .then(() => {
            toast({
              tone: 'success',
              title: '工作空间已归档',
              description: '正式资产和历史记录未被删除。',
            })
            navigate('/app/ai/workspaces')
          })
          .catch((caught: unknown) => {
            toast({
              tone: 'danger',
              title: '归档失败',
              description:
                caught instanceof Error ? caught.message : '请稍后重试。',
            })
          })
          .finally(() => setConfirmBusy(false))
      },
    })
  }

  function openRename() {
    if (!workspace) return
    setRenameValue(workspace.name)
    setRenameError(null)
    setRenameOpen(true)
  }

  async function saveRename() {
    if (!workspace || renameSaving) return
    const name = renameValue.trim()
    if (!name) {
      setRenameError('名称不能为空。')
      return
    }
    if (name.length > 120) {
      setRenameError('名称不能超过 120 个字符。')
      return
    }
    setRenameSaving(true)
    setRenameError(null)
    try {
      await updateBuilderWorkspace(projectId, workspaceId, { name })
      setRenameOpen(false)
      detail.reload()
      workspaces.reload()
      toast({ tone: 'success', title: '工作空间已重命名' })
    } catch (caught) {
      setRenameError(
        caught instanceof Error ? caught.message : '重命名失败，请稍后重试。',
      )
    } finally {
      setRenameSaving(false)
    }
  }

  if (detail.status === 'loading' && !detail.data) {
    return (
      <div className={styles.studioPage}>
        <Skeleton variant="rect" height={480} />
      </div>
    )
  }

  if (detail.status === 'error' && !detail.data) {
    if (detail.error.status === 403) {
      return (
        <div className={styles.studioPage}>
          <StatusPage
            code={403}
            title="无权访问此构建工作空间"
            description="服务端拒绝了当前账号的工作空间访问。该工作空间不会以空数据展示。"
            action={<Link to="/app/ai/workspaces">返回 My Workspaces</Link>}
          />
        </div>
      )
    }
    if (detail.error.status === 404) {
      return (
        <div className={styles.studioPage}>
          <StatusPage
            code={404}
            title="工作空间不存在"
            description="工作空间不存在，或不属于当前项目。"
            action={<Link to="/app/ai/workspaces">返回 My Workspaces</Link>}
          />
        </div>
      )
    }
    return (
      <div className={styles.studioPage}>
        <ErrorState
          title="工作空间加载失败"
          description="无法读取工作空间详情。"
          requestId={detail.error.requestId}
          onRetry={detail.reload}
        />
      </div>
    )
  }

  if (!workspace) {
    return (
      <div className={styles.studioPage}>
        <StatusPage
          code={404}
          title="工作空间不存在"
          description="未返回工作空间详情。"
          action={<Link to="/app/ai/workspaces">返回 My Workspaces</Link>}
        />
      </div>
    )
  }

  const archived = workspace.status !== 'active'
  const plan = plans[0] ?? null
  const displayStatus =
    activeStream.closeStatus ??
    effectiveActive?.status ??
    latestBuilderRun.data?.status ??
    null
  const displayRunStatus = displayStatus ? runStatus(displayStatus) : null
  const activeTerminal =
    !effectiveActive ||
    TERMINAL.has(activeStream.closeStatus ?? effectiveActive.status)

  return (
    <div className={styles.studioPage}>
      <div
        className={styles.studio}
        data-mode={mode}
        data-sessions={sessionsOpen ? 'true' : 'false'}
        data-inspector={showInspector ? 'true' : 'false'}
        data-pane={mobilePane}
      >
        <header className={styles.studioHeader}>
          <div className={styles.studioIdentity}>
            <span className={styles.coreMark} aria-hidden="true">
              <Icon icon={Sparkles} size="lg" />
            </span>
            <div className={styles.studioCopy}>
              <p className={styles.studioEyebrow}>
                AI BUILDER / CREATION STUDIO
              </p>
              <h1>{workspace.name}</h1>
              <p className={styles.studioMeta}>
                <span>{workspace.business_number}</span>
                <span>·</span>
                <span>{workspace.workspace_id.slice(0, 8)}…</span>
                <span>·</span>
                <span>{projectName}</span>
                <span>·</span>
                <span>{workspaceAssetIds.length} 个工作集资产</span>
                <span>·</span>
                <span>{plan ? '已有发布计划' : '尚无发布计划'}</span>
              </p>
            </div>
            <span className={styles.workspaceStatus}>
              <StatusBadge tone={workspaceStatus(workspace.status).tone}>
                {workspaceStatus(workspace.status).label}
              </StatusBadge>
            </span>
          </div>
          <div className={styles.studioActions}>
            <ProjectPicker
              projects={projectList}
              value={projectId}
              onChange={changeProject}
              note="切换项目会清空当前输入与未保存草稿"
            />
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={Pencil}
              onClick={openRename}
              disabled={archived || !canUseBuilder}
              aria-label="重命名"
            >
              重命名
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={Archive}
              onClick={archiveWorkspace}
              disabled={
                archived ||
                !canUseBuilder ||
                Boolean(effectiveActive && !activeTerminal)
              }
              title={
                archived
                  ? '工作空间已归档。'
                  : effectiveActive && !activeTerminal
                    ? '运行中不能归档。'
                    : undefined
              }
            >
              归档工作空间
            </Button>
            <Button
              size="sm"
              leadingIcon={CheckCircle2}
              onClick={() => setPlanOpen(true)}
              aria-label="发布准备"
            >
              发布准备
            </Button>
          </div>
        </header>

        <div className={styles.modeBar}>
          <div
            className={styles.modeGroup}
            role="group"
            aria-label="工作台模式"
          >
            {(
              [
                ['build', 'Build 构建'],
                ['edit', 'Edit 编辑'],
                ['debug', 'Debug 调试'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => changeMode(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <span className={styles.runChip} data-tone={displayRunStatus?.tone}>
            <span className={styles.runDot} aria-hidden="true" />
            Builder · {displayRunStatus?.label ?? '未执行'}
          </span>
          <div className={styles.panelToggles}>
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={Layers}
              onClick={() => {
                setSessionsOpen((current) => !current)
                setMobilePane('conversation')
              }}
              aria-label="会话"
            >
              会话
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={Layers}
              onClick={() => {
                if (window.matchMedia('(max-width: 960px)').matches) {
                  setShowInspector(true)
                  setMobilePane('inspector')
                } else {
                  setShowInspector((current) => !current)
                }
              }}
              aria-label="资产"
            >
              资产
            </Button>
            <Button
              variant="ghost"
              size="sm"
              leadingIcon={Sparkles}
              onClick={() => setConsoleOpen((current) => !current)}
              aria-label="调试台"
            >
              调试台
            </Button>
          </div>
        </div>

        {archived ? (
          <Alert
            tone="warning"
            title="工作空间已归档"
            description="会话、资产和计划仍可查看；构建、草稿保存与归档操作已禁用。归档不删除正式资产或历史记录。"
          />
        ) : null}

        <div className={styles.studioBody}>
          <SessionPanel
            workspaces={workspaces}
            currentId={workspaceId}
            onSelect={selectWorkspace}
            onNew={() => navigate('/app/ai/workspaces/new')}
            onArchive={archiveWorkspace}
            canUse={canUseBuilder}
            archived={archived}
            activeRunning={Boolean(effectiveActive && !activeTerminal)}
            onClose={() => setSessionsOpen(false)}
          />
          <StudioConversation
            messages={messages}
            assets={allAssets}
            prompt={prompt}
            onPromptChange={setPrompt}
            onSend={() => void sendMessage()}
            onCancel={() => void cancelActive()}
            sending={sending}
            canUse={canUseBuilder}
            archived={archived}
            activeRun={effectiveActive}
            stream={activeStream}
            sendError={sendError}
            onOpenAsset={selectAsset}
          />
          {showInspector ? (
            <AssetInspector
              projectId={projectId}
              user={user}
              workspaceStatus={workspace.status}
              workspaceAssetIds={workspaceAssetIds}
              assets={allAssets}
              assetsLoading={
                assets.status === 'loading' && assets.data === undefined
              }
              assetsError={assets.error}
              assetsReload={assets.reload}
              selectedAssetId={effectiveSelectedAssetId}
              onSelectAsset={selectAsset}
              modelResources={models.data ?? []}
              modelsLoading={
                models.status === 'loading' && models.data === undefined
              }
              onSaved={() => {
                assets.reload()
                detail.reload()
              }}
              onDirtyChange={handleDirtyChange}
            />
          ) : null}
        </div>

        <StudioDebugConsole
          projectId={projectId}
          user={user}
          open={consoleOpen}
          onToggle={() => setConsoleOpen((current) => !current)}
          builderRunIds={consoleBuilderRunIds}
          debugRunIds={debugRunIds}
          activeRun={effectiveActive}
          activeStream={activeStream}
          onRefreshWorkspace={() => {
            detail.reload()
            latestBuilderRun.reload()
          }}
        />
      </div>

      {sessionsOpen ? (
        <button
          type="button"
          className={styles.sessionsOverlay}
          onClick={() => setSessionsOpen(false)}
          aria-label="关闭会话列表"
        />
      ) : null}

      <StudioPlanDrawer
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        projectId={projectId}
        plans={plans}
        onPrefillPlanRequest={(text) => {
          setPrompt(text)
          changeMode('build')
          setTimeout(() => {
            document.getElementById('builder-prompt')?.focus()
          }, 0)
        }}
      />

      <Drawer
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        title="重命名工作空间"
        description="名称只影响工作空间显示，不修改资产或历史 Run。"
        size="sm"
        footer={
          <div className={styles.drawerFooter}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setRenameOpen(false)}
              disabled={renameSaving}
            >
              取消
            </Button>
            <Button
              size="sm"
              loading={renameSaving}
              onClick={() => void saveRename()}
            >
              保存名称
            </Button>
          </div>
        }
      >
        <label className={styles.field}>
          <span className={styles.fieldLabel}>工作空间名称</span>
          <input
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
            maxLength={120}
            disabled={renameSaving}
          />
          {renameError ? (
            <span className={styles.inlineError} role="alert">
              {renameError}
            </span>
          ) : null}
        </label>
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title ?? ''}
        description={confirm?.description ?? ''}
        confirmLabel={confirm?.confirmLabel}
        tone={confirm?.tone}
        loading={confirmBusy}
        onClose={() => {
          if (!confirmBusy) setConfirm(null)
        }}
        onConfirm={() => {
          const action = confirm?.onConfirm
          setConfirm(null)
          action?.()
        }}
      />
    </div>
  )
}

function SessionPanel({
  workspaces,
  currentId,
  onSelect,
  onNew,
  onArchive,
  canUse,
  archived,
  activeRunning,
  onClose,
}: {
  workspaces: ApiResource<BuilderWorkspace[]>
  currentId: string
  onSelect: (workspaceId: string) => void
  onNew: () => void
  onArchive: () => void
  canUse: boolean
  archived: boolean
  activeRunning: boolean
  onClose: () => void
}) {
  return (
    <aside className={styles.sessions} aria-label="构建工作空间列表">
      <header className={styles.sessionHead}>
        <div>
          <h2>构建工作空间</h2>
          <p>真实 Workspace 列表</p>
        </div>
        <div className={styles.sessionActions}>
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={Plus}
            onClick={onNew}
            disabled={!canUse}
            aria-label="新建构建工作空间"
          />
          <button
            type="button"
            className={styles.sessionClose}
            onClick={onClose}
            aria-label="关闭会话列表"
          >
            <Icon icon={X} size="sm" />
          </button>
        </div>
      </header>
      <div className={styles.sessionScroll}>
        {workspaces.status === 'loading' && !workspaces.data ? (
          <div
            className={styles.sessionLoading}
            role="status"
            aria-label="正在加载工作空间"
          >
            <Skeleton variant="rect" height={54} />
            <Skeleton variant="rect" height={54} />
          </div>
        ) : workspaces.status === 'error' && !workspaces.data ? (
          <div className={styles.sessionEmpty}>
            <EmptyState
              size="compact"
              icon={Layers}
              title="工作空间加载失败"
              description="对话与当前工作空间仍可用。"
              action={
                <Button variant="ghost" size="sm" onClick={workspaces.reload}>
                  重试
                </Button>
              }
            />
          </div>
        ) : (workspaces.data ?? []).length === 0 ? (
          <div className={styles.sessionEmpty}>
            <EmptyState
              size="compact"
              icon={Layers}
              title="暂无工作空间"
              description="创建一个真实工作空间开始构建。"
              action={
                <Button size="sm" leadingIcon={Plus} onClick={onNew}>
                  新建
                </Button>
              }
            />
          </div>
        ) : (
          (workspaces.data ?? []).map((workspace) => {
            const status = workspaceStatus(workspace.status)
            return (
              <button
                key={workspace.workspace_id}
                type="button"
                className={styles.sessionRow}
                data-active={workspace.workspace_id === currentId || undefined}
                onClick={() => onSelect(workspace.workspace_id)}
              >
                <span className={styles.sessionRowTop}>
                  <strong>{workspace.name}</strong>
                  <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                </span>
                <small>
                  {workspace.business_number} ·{' '}
                  {formatShortTimestamp(workspace.updated_at)}
                </small>
              </button>
            )
          })
        )}
      </div>
      <footer className={styles.sessionFoot}>
        <Button
          variant="secondary"
          size="sm"
          leadingIcon={ArrowLeft}
          onClick={onArchive}
          disabled={archived || !canUse || activeRunning}
          title={
            archived
              ? '工作空间已归档。'
              : activeRunning
                ? '运行中不能归档；请等待终态或先提交取消请求。'
                : undefined
          }
        >
          归档当前工作空间
        </Button>
        <Link to="/app/ai/workspaces" className={styles.allLink}>
          全部工作空间
          <Icon icon={ChevronRight} size="sm" />
        </Link>
      </footer>
    </aside>
  )
}
