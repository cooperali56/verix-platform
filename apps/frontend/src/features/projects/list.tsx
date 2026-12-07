import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ApiError, apiErrorMessage } from '@/api/errors'
import { sessionSignal } from '@/api/session-scope'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { BusinessNumber } from '@/components/ui/entity-id'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { AccessDenied, can, usePermissions } from '@/features/auth'

import { createProject, projectsQuery, type ProjectCreate } from './api'

export function ProjectsPage() {
  const permissions = usePermissions()
  return can(permissions, 'project:read') ? (
    <ProjectList canCreate={can(permissions, 'project:create')} />
  ) : (
    <AccessDenied />
  )
}

function ProjectList({ canCreate }: { canCreate: boolean }) {
  const { t, i18n } = useTranslation(['projects', 'common'])
  const result = useQuery(projectsQuery)
  const [creating, setCreating] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
  })
  if (result.error instanceof ApiError && result.error.status === 403)
    return <AccessDenied />
  return (
    <div className="page page-layout-fluid grid min-w-0 gap-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="page-title">{t('title')}</h1>
          <p className="page-description">{t('intro')}</p>
        </div>
        {canCreate && (
          <Button ref={trigger} onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" data-icon="inline-start" />
            {t('new')}
          </Button>
        )}
      </header>
      {result.isPending ? (
        <LoadingState label={t('loading')} />
      ) : result.isError ? (
        <ErrorState>
          <div className="flex flex-wrap items-center gap-2">
            {t(apiErrorMessage(result.error), { ns: 'common' })}
            <Button
              variant="outline"
              size="sm"
              onClick={() => void result.refetch()}
            >
              {t('common:retry')}
            </Button>
          </div>
        </ErrorState>
      ) : result.data.length ? (
        <DataTable
          label={t('title')}
          empty={t('empty')}
          rows={result.data}
          rowKey={(project) => project.id}
          columns={[
            {
              key: 'name',
              label: t('name'),
              render: (project) => (
                <Link
                  className="wrap-anywhere rounded font-medium text-primary hover:underline"
                  to="/projects/$projectId"
                  params={{ projectId: project.id }}
                >
                  {project.name}
                </Link>
              ),
            },
            {
              key: 'number',
              label: t('number'),
              render: (project) => (
                <BusinessNumber value={project.business_number} />
              ),
            },
            {
              key: 'created',
              label: t('created'),
              render: (project) => date.format(new Date(project.created_at)),
            },
          ]}
        />
      ) : (
        <EmptyState
          title={t('empty')}
          description={t(canCreate ? 'emptyCanCreate' : 'emptyHint')}
        />
      )}
      {canCreate && creating && (
        <CreateProject
          close={() => setCreating(false)}
          returnFocus={() => trigger.current?.focus()}
        />
      )}
    </div>
  )
}

function CreateProject({
  close,
  returnFocus,
}: {
  close: () => void
  returnFocus: () => void
}) {
  const { t } = useTranslation(['projects', 'common'])
  const navigate = useNavigate()
  const client = useQueryClient()
  const nameId = useId()
  const descriptionId = useId()
  const nameInput = useRef<HTMLInputElement>(null)
  const submitting = useRef(false)
  const mutation = useMutation({
    mutationFn: async (payload: ProjectCreate) => {
      const scope = sessionSignal()
      return { project: await createProject(payload), scope }
    },
    onSuccess: ({ project, scope }) => {
      if (scope.aborted) return
      void client.invalidateQueries({ queryKey: projectsQuery.queryKey })
      toast.success(t('createdToast'))
      close()
      void navigate({
        to: '/projects/$projectId',
        params: { projectId: project.id },
      })
    },
    onSettled: () => {
      submitting.current = false
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') ?? '').trim()
    if (!name) {
      nameInput.current?.setCustomValidity(t('nameRequired'))
      nameInput.current?.reportValidity()
      return
    }
    submitting.current = true
    const description = String(data.get('description') ?? '').trim()
    mutation.mutate({ name, description: description || null })
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !submitting.current) close()
      }}
    >
      <DialogContent
        showCloseButton={!mutation.isPending}
        className="max-h-[calc(100svh-2rem)] overflow-y-auto"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          returnFocus()
        }}
      >
        <DialogTitle>{t('new')}</DialogTitle>
        <DialogDescription>{t('formHint')}</DialogDescription>
        <form
          className="grid gap-4"
          onSubmit={submit}
          aria-busy={mutation.isPending}
        >
          <label className="grid gap-1.5 text-sm font-medium" htmlFor={nameId}>
            {t('name')}
            <input
              ref={nameInput}
              id={nameId}
              name="name"
              className="role-input"
              required
              maxLength={120}
              disabled={mutation.isPending}
              onChange={(event) => event.currentTarget.setCustomValidity('')}
            />
          </label>
          <label
            className="grid gap-1.5 text-sm font-medium"
            htmlFor={descriptionId}
          >
            {t('description')}
            <textarea
              id={descriptionId}
              name="description"
              className="role-input resize-y"
              rows={3}
              maxLength={1000}
              disabled={mutation.isPending}
            />
          </label>
          {mutation.isError && (
            <ErrorState>
              {t(apiErrorMessage(mutation.error), { ns: 'common' })}
            </ErrorState>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              type="button"
              onClick={close}
              disabled={mutation.isPending}
            >
              {t('common:cancel')}
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {t(mutation.isPending ? 'creating' : 'create')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
