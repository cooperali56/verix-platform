import {
  Boxes,
  Layers,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  StatusPage,
  Surface,
} from '@/design-system'
import { useAuth, hasPermission, type AuthUser } from '@/modules/auth'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import { AiComposer } from './components/ai-composer'
import { CapabilityDiscovery } from './components/capability-discovery'
import { IntelligenceCore } from './components/intelligence-core'
import { RecentPanel, RecentRow } from './components/recent-work'
import {
  listAiAssets,
  listAiProjects,
  listAiRuns,
  listBuilderWorkspaces,
  type AiProject,
} from './api'
import styles from './ai-hub.module.css'
import {
  assetMeta,
  assetStatus,
  runMeta,
  runStatus,
  workspaceMeta,
  workspaceStatus,
  ASSET_TYPE_LABELS,
} from './labels'
import {
  persistSelectedProject,
  readSelectedProject,
} from './project-selection'

export function AiHubWorkspacePage() {
  useDocumentTitle('AI Workspace · AI Hub · VERIX')
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const projects = useApiResource(
    'ai-hub-projects',
    listAiProjects,
    Boolean(user),
  )
  const [selectedProjectId, setSelectedProjectId] = useState(() =>
    readSelectedProject(user?.id),
  )
  const [announcement, setAnnouncement] = useState('')

  const projectList = useMemo(() => projects.data ?? [], [projects.data])
  const project = useMemo(() => {
    if (projectList.length === 0) return undefined
    return (
      projectList.find((item) => item.id === selectedProjectId) ??
      projectList[0]
    )
  }, [projectList, selectedProjectId])

  useEffect(() => {
    if (project) persistSelectedProject(user?.id, project.id)
  }, [project, user?.id])

  if (!user) return null

  if (projects.status === 'loading' && !projects.data) {
    return (
      <div className={styles.page} data-page="ai-hub">
        <PageHeader
          eyebrow="YOUR AI WORKSPACE"
          title="AI Workspace"
          description="使用已发布的 AI 能力，或通过对话构建属于你的测试专家。"
        />
        <div
          className={styles.pageLoading}
          role="status"
          aria-label="正在加载项目上下文"
        >
          <Skeleton variant="rect" height={220} />
          <Skeleton variant="rect" height={140} />
          <Skeleton variant="rect" height={120} />
        </div>
      </div>
    )
  }

  if (projects.status === 'error' && !projects.data) {
    if (projects.error.status === 403) {
      return (
        <div className={styles.page} data-page="ai-hub">
          <StatusPage
            code={403}
            title="无法读取项目上下文"
            description="AI Hub 的所有数据按项目隔离。当前账号缺少 project:read，无法确定可用项目。"
          />
        </div>
      )
    }
    return (
      <div className={styles.page} data-page="ai-hub">
        <ErrorState
          title="项目上下文加载失败"
          description="无法读取当前账号可访问的项目，AI Hub 数据暂不可用。"
          requestId={projects.error.requestId}
          onRetry={projects.reload}
        />
      </div>
    )
  }

  if (!project) {
    return (
      <div className={styles.page} data-page="ai-hub">
        <PageHeader
          eyebrow="YOUR AI WORKSPACE"
          title="AI Workspace"
          description="使用已发布的 AI 能力，或通过对话构建属于你的测试专家。"
        />
        <Surface variant="open" className={styles.noProject}>
          <EmptyState
            icon={Layers}
            title="没有可用项目"
            description="AI Hub 的构建、执行和资产都归属于项目。请联系管理员创建项目，并在项目中授予 AI 权限。"
          />
        </Surface>
      </div>
    )
  }

  function changeProject(nextId: string) {
    if (nextId === project?.id) return
    setSelectedProjectId(nextId)
    persistSelectedProject(user?.id, nextId)
    const next = projectList.find((item) => item.id === nextId)
    setAnnouncement(`已切换到项目 ${next?.name ?? nextId}，当前输入已清空。`)
  }

  return (
    <div className={styles.page} data-page="ai-hub">
      <PageHeader
        eyebrow="YOUR AI WORKSPACE"
        title="AI Workspace"
        description="使用已发布的 AI 能力，或通过对话构建属于你的测试专家。"
        actions={
          <div className={styles.projectPicker}>
            <label htmlFor="ai-hub-project">当前项目</label>
            <select
              id="ai-hub-project"
              value={project.id}
              onChange={(event) => changeProject(event.target.value)}
              aria-describedby="ai-hub-project-note"
            >
              {projectList.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <span id="ai-hub-project-note">切换项目会清空当前输入</span>
          </div>
        }
      />

      <p className={styles.visuallyHidden} role="status" aria-live="polite">
        {announcement}
      </p>

      <AiHubContent key={project.id} project={project} user={user} />
    </div>
  )
}

function AiHubContent({
  project,
  user,
}: {
  project: AiProject
  user: AuthUser
}) {
  const navigate = useNavigate()
  const canReadWorkspaces = hasPermission(user, 'ai:builder:use')
  const canReadRuns = hasPermission(user, 'ai:run:read')
  const canReadAssets = hasPermission(user, 'ai:asset:read')
  const canReadCapabilities = hasPermission(user, 'ai:capability:read')
  const canExecute = hasPermission(user, 'ai:run:submit')
  const canBuild = hasPermission(user, 'ai:builder:use')

  const workspaces = useApiResource(
    `ai-hub-workspaces:${project.id}`,
    (signal) => listBuilderWorkspaces(project.id, signal),
    canReadWorkspaces,
  )
  const runs = useApiResource(
    `ai-hub-runs:${project.id}`,
    (signal) => listAiRuns(project.id, signal),
    canReadRuns,
  )
  const assets = useApiResource(
    `ai-hub-assets:${project.id}`,
    (signal) => listAiAssets(project.id, signal),
    canReadAssets,
  )

  return (
    <>
      <section className={styles.hero} aria-labelledby="ai-hub-hero-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>VERIX / INTELLIGENCE</p>
          <h2 id="ai-hub-hero-title">
            今天，想用 <span>AI</span> 完成什么？
          </h2>
          <p className={styles.heroLead}>
            使用已发布的 AI 能力，或通过对话构建属于你的测试专家。
          </p>
          <AiComposer
            canUse={canExecute}
            canBuild={canBuild}
            onStartBuild={(intent) =>
              navigate('/app/ai/workspaces/new', {
                state: { initialIntent: intent },
              })
            }
          />
        </div>
        <IntelligenceCore />
      </section>

      <CapabilityDiscovery
        canRead={canReadCapabilities}
        canExecute={canExecute}
      />

      <section className={styles.section} aria-labelledby="ai-recent-title">
        <header className={styles.sectionHead}>
          <div>
            <h2 id="ai-recent-title">继续工作</h2>
            <p>从上一次构建、执行或编辑继续；每个区块独立加载与重试。</p>
          </div>
        </header>

        <div className={styles.recentGrid}>
          <RecentPanel
            title="最近构建"
            icon={Sparkles}
            allTarget="→"
            allTo="/app/ai/workspaces"
            canRead={canReadWorkspaces}
            permissionCode="ai:builder:use"
            resource={workspaces}
            emptyTitle="还没有构建工作空间"
            emptyDescription="Builder Studio 交付后，可在这里恢复当前项目的最近构建。"
            countLabel={(total) =>
              total >= 100
                ? '已加载最近 100 个构建；显示 3 个，接口上限 100，可能不是全部。'
                : `当前项目共 ${total} 个构建；显示最近 3 个。`
            }
          >
            {(items) =>
              items.map((workspace) => {
                const status = workspaceStatus(workspace.status)
                return (
                  <RecentRow
                    key={workspace.workspace_id}
                    icon={Sparkles}
                    title={workspace.name}
                    meta={workspaceMeta(workspace)}
                    statusLabel={status.label}
                    statusTone={status.tone}
                    targetNote="打开 Builder Studio"
                    to={`/app/ai/workspaces/${workspace.workspace_id}`}
                  />
                )
              })
            }
          </RecentPanel>

          <RecentPanel
            title="最近使用"
            icon={RefreshCw}
            allTarget="→"
            allReason="Runs 页面尚未交付（Page 07）。"
            canRead={canReadRuns}
            permissionCode="ai:run:read"
            resource={runs}
            emptyTitle="还没有执行记录"
            emptyDescription="Execution Studio 交付后，正式 Run 会显示在这里。"
            countLabel={(total) =>
              total >= 100
                ? '已加载最近 100 条 Run；显示 3 条，接口上限 100，可能不是全部。'
                : `当前项目共 ${total} 条 Run；显示最近 3 条。`
            }
          >
            {(items) =>
              items.map((run) => {
                const status = runStatus(run.status)
                return (
                  <RecentRow
                    key={run.id}
                    icon={RefreshCw}
                    title={`Run ${run.business_number}`}
                    meta={`${runMeta(run)} · 能力 ${run.capability_id.slice(0, 8)}`}
                    statusLabel={status.label}
                    statusTone={status.tone}
                    targetNote="详情入口待 Page 07"
                  />
                )
              })
            }
          </RecentPanel>

          <RecentPanel
            title="最近编辑"
            icon={Boxes}
            allTarget="→"
            allReason="Assets 页面尚未交付（Page 05）。"
            canRead={canReadAssets}
            permissionCode="ai:asset:read"
            resource={assets}
            emptyTitle="还没有 AI 资产"
            emptyDescription="资产页面交付后，草稿和正式版本会按更新时间显示在这里。"
            countLabel={(total) =>
              total > 3
                ? `当前项目共 ${total} 个资产；按更新时间显示最近 3 个。`
                : `当前项目共 ${total} 个资产。`
            }
          >
            {(items) =>
              items.map((asset) => {
                const status = assetStatus(asset)
                return (
                  <RecentRow
                    key={asset.id}
                    icon={Boxes}
                    title={asset.name}
                    meta={`${ASSET_TYPE_LABELS[asset.type] ?? asset.type} · ${assetMeta(asset)}`}
                    statusLabel={status.label}
                    statusTone={status.tone}
                    targetNote="编辑入口待 Page 05"
                  />
                )
              })
            }
          </RecentPanel>
        </div>
      </section>

      <Surface variant="subtle" className={styles.auxPanel}>
        <div className={styles.auxCopy}>
          <p className={styles.eyebrow}>SUPPORTING WORK</p>
          <h2>辅助操作</h2>
          <p>手动创建资产和首次模型配置将在对应页面交付后开放。</p>
        </div>
        <div className={styles.auxActions}>
          <Button
            variant="secondary"
            leadingIcon={Plus}
            disabled
            title="Assets 页面尚未交付（Page 05）。"
          >
            手动创建资产
            <span className={styles.auxPage}>Page 05</span>
          </Button>
          <Button
            variant="secondary"
            leadingIcon={Settings2}
            disabled
            title="Resources 页面尚未交付（Page 06）。"
          >
            首次配置模型
            <span className={styles.auxPage}>Page 06</span>
          </Button>
        </div>
      </Surface>
    </>
  )
}
