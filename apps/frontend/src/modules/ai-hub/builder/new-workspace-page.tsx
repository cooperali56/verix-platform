import { ArrowLeft, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import {
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
  Surface,
} from '@/design-system'
import { hasPermission } from '@/modules/auth'
import { isApiError, userMessage } from '@/shared/api'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import { useAiProject } from '../use-ai-project'
import { createBuilderWorkspace } from './builder-api'
import styles from './builder-shared.module.css'
import { ProjectPicker } from './components/project-picker'

type NewWorkspaceState = {
  initialIntent?: string
}

export function NewWorkspacePage() {
  useDocumentTitle('新建 AI 构建 · AI Hub · VERIX')
  const navigate = useNavigate()
  const location = useLocation()
  const state = (location.state ?? {}) as NewWorkspaceState
  const { user, projects, projectList, project, selectProject } = useAiProject()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [intent, setIntent] = useState(state.initialIntent ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!user) return null

  if (projects.status === 'loading' && !projects.data) {
    return (
      <div className={styles.page}>
        <PageHeader
          eyebrow="AI BUILDER / NEW WORKSPACE"
          title="新建 AI 构建"
          description="创建真实构建工作空间。初始需求只预填，不会自动发送。"
        />
        <Skeleton variant="rect" height={220} />
      </div>
    )
  }

  if (projects.status === 'error' && !projects.data) {
    return (
      <div className={styles.page}>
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
      <div className={styles.page}>
        <PageHeader
          eyebrow="AI BUILDER / NEW WORKSPACE"
          title="新建 AI 构建"
          description="创建真实构建工作空间。初始需求只预填，不会自动发送。"
        />
        <Surface variant="open" className={styles.panel}>
          <EmptyState
            title="没有可用项目"
            description="构建工作空间必须归属于项目。请先由管理员创建项目并授予 AI 权限。"
          />
        </Surface>
      </div>
    )
  }

  const canBuild = hasPermission(user, 'ai:builder:use')

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!project || !canBuild || submitting) return
    const trimmed = name.trim()
    if (!trimmed) {
      setError('请输入工作空间名称。')
      return
    }
    if (trimmed.length > 120) {
      setError('工作空间名称不能超过 120 个字符。')
      return
    }
    if (description.trim().length > 500) {
      setError('说明不能超过 500 个字符。')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const workspace = await createBuilderWorkspace(
        project.id,
        trimmed,
        description.trim() || null,
      )
      navigate(`/app/ai/workspaces/${workspace.workspace_id}`, {
        replace: true,
        state: { initialIntent: intent.trim() },
      })
    } catch (caught) {
      setError(
        isApiError(caught) && caught.status === 409
          ? '同名工作空间已存在，请换一个名称。'
          : userMessage(caught, '工作空间创建失败，请稍后重试。'),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="AI BUILDER / NEW WORKSPACE"
        title="新建 AI 构建"
        description="创建真实构建工作空间。初始需求只预填，不会自动发送。"
        actions={
          <ProjectPicker
            projects={projectList}
            value={project.id}
            onChange={selectProject}
            disabled={submitting}
          />
        }
      />

      {!canBuild ? (
        <Surface variant="open" className={styles.panel}>
          <EmptyState
            title="无 Builder 访问权限"
            description="当前账号缺少 ai:builder:use，不能创建工作空间。"
          />
        </Surface>
      ) : (
        <Surface className={styles.panel}>
          <form className={styles.form} onSubmit={onSubmit}>
            <div className={styles.field}>
              <label htmlFor="workspace-name">工作空间名称</label>
              <input
                id="workspace-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={120}
                placeholder="例如：API 测试设计专家"
                required
                disabled={submitting}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="workspace-description">说明（可选）</label>
              <textarea
                id="workspace-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={500}
                rows={3}
                placeholder="这个工作空间要解决什么问题？"
                disabled={submitting}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="workspace-intent">初始构建需求（仅预填）</label>
              <textarea
                id="workspace-intent"
                value={intent}
                onChange={(event) => setIntent(event.target.value)}
                maxLength={3000}
                rows={5}
                placeholder="例如：创建一个测试设计 Agent，复用边界值分析 Skill，输出结构化测试用例。"
                disabled={submitting}
              />
              <p className={styles.formHint}>
                创建后进入 Builder
                Studio；需求只会出现在输入框，必须由你明确发送才会执行。
              </p>
            </div>
            {error ? (
              <p className={styles.errorText} role="alert">
                {error}
              </p>
            ) : null}
            <div className={styles.formActions}>
              <Button
                type="button"
                variant="secondary"
                leadingIcon={ArrowLeft}
                onClick={() => navigate('/app/ai/workspaces')}
                disabled={submitting}
              >
                返回列表
              </Button>
              <Button type="submit" leadingIcon={Plus} loading={submitting}>
                创建并进入 Studio
              </Button>
            </div>
          </form>
        </Surface>
      )}
    </div>
  )
}
