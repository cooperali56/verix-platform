import { useQuery } from '@tanstack/react-query'
import { Link, Outlet, useNavigate } from '@tanstack/react-router'
import { createContext, useContext } from 'react'
import { useTranslation } from 'react-i18next'

import { ApiError, apiErrorMessage } from '@/api/errors'
import { Button } from '@/components/ui/button'
import { BusinessNumber, TechnicalID } from '@/components/ui/entity-id'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { AccessDenied, can, usePermissions } from '@/features/auth'

import {
  projectIdPattern,
  projectQuery,
  projectsQuery,
  type Project,
} from './api'

const ProjectContext = createContext<Project | null>(null)

export function useProjectContext() {
  const project = useContext(ProjectContext)
  if (!project) throw new Error('Project scope required')
  return project
}

export function useProjectLocation(projectId: string | undefined) {
  const permission = can(usePermissions(), 'project:read')
  const result = useQuery({
    ...projectQuery(projectId?.toLowerCase() ?? ''),
    enabled: Boolean(
      permission && projectId && projectIdPattern.test(projectId),
    ),
  })
  return permission && !result.isError ? result.data : undefined
}

export function ProjectScope({ projectId }: { projectId: string }) {
  if (!projectIdPattern.test(projectId)) return <MissingProject />
  const id = projectId.toLowerCase()
  return <ActiveProject key={id} projectId={id} />
}

function MissingProject() {
  const { t } = useTranslation('projects')
  return (
    <div className="page page-layout-reading">
      <EmptyState title={t('missing')} description={t('missingHint')}>
        <Button asChild variant="outline">
          <Link to="/projects">{t('returnToProjects')}</Link>
        </Button>
      </EmptyState>
    </div>
  )
}

function ActiveProject({ projectId }: { projectId: string }) {
  const allowed = can(usePermissions(), 'project:read')
  const result = useQuery({ ...projectQuery(projectId), enabled: allowed })
  const { t } = useTranslation(['projects', 'common'])
  const error = result.error
  if (!allowed || (error instanceof ApiError && error.status === 403))
    return <AccessDenied />
  if (error instanceof ApiError && error.status === 404)
    return <MissingProject />
  return (
    <div className="page page-layout-workspace grid min-w-0 gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-3">
        <Button asChild variant="outline" size="sm">
          <Link to="/projects">{t('returnToProjects')}</Link>
        </Button>
        <ProjectSwitcher projectId={projectId} />
      </div>
      {result.isPending ? (
        <LoadingState label={t('loading')} />
      ) : result.isError ? (
        <ErrorState>
          <div className="flex flex-wrap items-center gap-2">
            {t(apiErrorMessage(error), { ns: 'common' })}
            <Button
              variant="outline"
              size="sm"
              onClick={() => void result.refetch()}
            >
              {t('common:retry')}
            </Button>
          </div>
        </ErrorState>
      ) : (
        <ProjectContext.Provider value={result.data}>
          <Outlet />
        </ProjectContext.Provider>
      )}
    </div>
  )
}

function ProjectSwitcher({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects')
  const navigate = useNavigate()
  const projects = useQuery(projectsQuery)
  const items = projects.data ?? []
  return (
    <div className="grid min-w-0 gap-1">
      <label className="grid max-w-full gap-1 text-sm font-medium">
        {t('switchProject')}
        <select
          className="role-input w-full max-w-72"
          disabled={projects.isPending || projects.isError}
          value={projectId}
          onChange={(event) =>
            void navigate({
              to: '/projects/$projectId',
              params: { projectId: event.currentTarget.value },
            })
          }
        >
          {!items.some(({ id }) => id === projectId) && (
            <option value={projectId}>{t('switchPlaceholder')}</option>
          )}
          {items.map(({ id, name, business_number }) => (
            <option key={id} value={id}>
              {t('switchOption', { name, number: business_number })}
            </option>
          ))}
        </select>
      </label>
      {projects.isError && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => void projects.refetch()}
        >
          {t('retryProjects')}
        </Button>
      )}
    </div>
  )
}

export function ProjectOverview() {
  const project = useProjectContext()
  const { t, i18n } = useTranslation('projects')
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  return (
    <section className="grid min-w-0 gap-5" aria-labelledby="project-heading">
      <header>
        <h1 id="project-heading" className="page-title wrap-anywhere">
          {project.name}
        </h1>
        <p className="page-description">{t('overview')}</p>
      </header>
      <div className="page-card rounded-lg border bg-card">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">{t('number')}</dt>
            <dd>
              <BusinessNumber value={project.business_number} />
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('created')}</dt>
            <dd>{date.format(new Date(project.created_at))}</dd>
          </div>
          <div className="min-w-0 sm:col-span-2">
            <dt className="text-muted-foreground">{t('description')}</dt>
            <dd className="wrap-anywhere whitespace-pre-wrap">
              {project.description || t('noDescription')}
            </dd>
          </div>
        </dl>
        <TechnicalID value={project.id} />
      </div>
    </section>
  )
}
