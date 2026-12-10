import { ArrowRight, Archive, Layers, Plus, RefreshCw } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import {
  Button,
  EmptyState,
  ErrorState,
  Icon,
  PageHeader,
  Skeleton,
  StatusBadge,
  Surface,
} from '@/design-system'
import { hasPermission } from '@/modules/auth'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import { workspaceMeta, workspaceStatus } from '../labels'
import { useAiProject } from '../use-ai-project'
import { listBuilderWorkspaces, type BuilderWorkspace } from './builder-api'
import styles from './builder-shared.module.css'
import { ProjectPicker } from './components/project-picker'

export function MyWorkspacesPage() {
  useDocumentTitle('My Workspaces · AI Hub · VERIX')
  const navigate = useNavigate()
  const { user, projects, projectList, project, selectProject } = useAiProject()

  if (!user) return null

  if (projects.status === 'loading' && !projects.data) {
    return (
      <div className={styles.page}>
        <PageHeader
          eyebrow="AI BUILDER / WORKSPACES"
          title="My Workspaces"
          description="恢复已有构建工作空间，或开始一次新的 AI 构建。"
        />
        <Skeleton variant="rect" height={180} />
      </div>
    )
  }

  if (projects.status === 'error' && !projects.data) {
    return (
      <div className={styles.page}>
        <ErrorState
          title="项目上下文加载失败"
          description={
            projects.error.status === 403
              ? '当前账号缺少 project:read，无法确定可用项目。'
              : '无法读取当前账号可访问的项目。'
          }
          requestId={projects.error.requestId}
          onRetry={projects.reload}
        />
      </div>
    )
  }

  if (!project) {
    return (
      <div className={styles.page}>
        <PageHeader
          eyebrow="AI BUILDER / WORKSPACES"
          title="My Workspaces"
          description="恢复已有构建工作空间，或开始一次新的 AI 构建。"
        />
        <Surface variant="open" className={styles.panel}>
          <EmptyState
            icon={Layers}
            title="没有可用项目"
            description="AI Hub 的构建工作空间归属于项目。请联系管理员创建项目并授予 AI 权限。"
          />
        </Surface>
      </div>
    )
  }

  const canBuild = hasPermission(user, 'ai:builder:use')

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="AI BUILDER / WORKSPACES"
        title="My Workspaces"
        description="恢复已有构建工作空间，或开始一次新的 AI 构建。"
        actions={
          <div className={styles.headerActions}>
            <ProjectPicker
              projects={projectList}
              value={project.id}
              onChange={selectProject}
            />
            <Button
              leadingIcon={Plus}
              onClick={() => navigate('/app/ai/workspaces/new')}
              disabled={!canBuild}
              title={!canBuild ? '当前账号缺少 ai:builder:use。' : undefined}
            >
              新建 AI 构建
            </Button>
          </div>
        }
      />
      <WorkspaceList
        key={project.id}
        projectId={project.id}
        canBuild={canBuild}
      />
    </div>
  )
}

function WorkspaceList({
  projectId,
  canBuild,
}: {
  projectId: string
  canBuild: boolean
}) {
  const navigate = useNavigate()
  const workspaces = useApiResource(
    `ai-builder-workspaces:${projectId}`,
    (signal) => listBuilderWorkspaces(projectId, signal),
    canBuild,
  )

  if (!canBuild) {
    return (
      <Surface variant="open" className={styles.panel}>
        <EmptyState
          icon={Layers}
          title="无 Builder 访问权限"
          description="当前账号缺少 ai:builder:use。工作空间列表不会以空数据代替权限不足。"
        />
      </Surface>
    )
  }

  if (workspaces.status === 'loading' && !workspaces.data) {
    return (
      <Surface className={styles.panel}>
        <div role="status" aria-label="正在加载工作空间">
          <Skeleton variant="rect" height={64} />
          <Skeleton variant="rect" height={64} />
          <Skeleton variant="rect" height={64} />
        </div>
      </Surface>
    )
  }

  if (workspaces.status === 'error' && !workspaces.data) {
    const forbidden = workspaces.error.status === 403
    return (
      <Surface variant="open" className={styles.panel}>
        <EmptyState
          icon={Layers}
          title={forbidden ? '无权限查看工作空间' : '工作空间加载失败'}
          description={
            forbidden
              ? '服务端拒绝了 ai:builder:use 请求，不能用空数据代替。'
              : '其他页面仍可独立使用，可在此重试。'
          }
          action={
            forbidden ? undefined : (
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={RefreshCw}
                onClick={workspaces.reload}
              >
                重试
              </Button>
            )
          }
        />
      </Surface>
    )
  }

  const items = workspaces.data ?? []
  if (items.length === 0) {
    return (
      <Surface variant="open" className={styles.panel}>
        <EmptyState
          icon={Layers}
          title="还没有构建工作空间"
          description="创建工作空间后，初始需求只会预填，由你确认后才发送给 Builder。"
          action={
            <Button
              leadingIcon={Plus}
              onClick={() => navigate('/app/ai/workspaces/new')}
            >
              新建 AI 构建
            </Button>
          }
        />
      </Surface>
    )
  }

  return (
    <Surface className={styles.panel} style={{ padding: 0 }}>
      <ul className={styles.list} aria-label="构建工作空间">
        {items.map((workspace) => (
          <li key={workspace.workspace_id}>
            <WorkspaceRow workspace={workspace} />
          </li>
        ))}
      </ul>
      <p className={styles.scope}>
        {items.length >= 100
          ? '已加载最近 100 个构建工作空间（接口上限）；列表可能不是全部。'
          : `当前项目共 ${items.length} 个构建工作空间，按更新时间倒序。`}
      </p>
    </Surface>
  )
}

function WorkspaceRow({ workspace }: { workspace: BuilderWorkspace }) {
  const status = workspaceStatus(workspace.status)
  return (
    <Link
      className={styles.row}
      to={`/app/ai/workspaces/${workspace.workspace_id}`}
    >
      <span className={styles.rowIcon} aria-hidden="true">
        {workspace.status === 'archived' ? (
          <Icon icon={Archive} size="sm" />
        ) : (
          <Icon icon={Layers} size="sm" />
        )}
      </span>
      <span className={styles.rowCopy}>
        <strong>{workspace.name}</strong>
        <small>{workspaceMeta(workspace)}</small>
      </span>
      <span className={styles.rowMeta}>
        <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
        <Icon icon={ArrowRight} size="sm" className={styles.rowArrow} />
      </span>
    </Link>
  )
}
