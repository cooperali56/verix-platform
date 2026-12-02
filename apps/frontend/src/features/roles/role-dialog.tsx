import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { apiClient } from '@/api/client'
import { ApiError, apiErrorMessage } from '@/api/errors'
import type { Permission } from '@/api/permissions'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { syncPrincipal } from '@/features/auth'

import { rolesQuery, type Role } from './queries'

export type RoleAction =
  { type: 'create' } | { type: 'edit' | 'delete'; role: Role }

export function RoleDialog({
  action,
  allowed,
  close,
}: {
  action: RoleAction
  allowed: readonly Permission[]
  close: () => void
}) {
  const { t } = useTranslation(['roles', 'common'])
  const queryClient = useQueryClient()
  const role = 'role' in action ? action.role : undefined
  const removing = action.type === 'delete'
  const [selected, setSelected] = useState<Permission[]>(
    role?.permissions ?? [],
  )
  const busy = useRef(false)
  const cancel = useRef<HTMLButtonElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const mutation = useMutation({
    mutationFn: async (name: string) => {
      if (removing && role) await apiClient.delete(`/identity/roles/${role.id}`)
      else {
        const payload = { name, permissions: selected }
        if (role) await apiClient.put(`/identity/roles/${role.id}`, payload)
        else await apiClient.post('/identity/roles', payload)
      }
    },
    onSuccess: () => {
      toast.success(t(removing ? 'deleted' : 'saved'))
      void queryClient.invalidateQueries({ queryKey: rolesQuery.queryKey })
      void syncPrincipal().catch(() => undefined)
      close()
    },
    onSettled: () => {
      busy.current = false
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    busy.current = true
    mutation.mutate(nameInput.current?.value.trim() ?? '')
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy.current) close()
      }}
    >
      <DialogContent
        className="max-h-[calc(100svh-2rem)] overflow-y-auto"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          if (removing) cancel.current?.focus()
          else nameInput.current?.focus()
        }}
      >
        <DialogTitle className="text-lg font-semibold">
          {t(action.type)}
        </DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {removing
            ? t('deleteDescription', { name: role?.name })
            : t('editDescription')}
        </DialogDescription>
        <form
          className="grid gap-4"
          onSubmit={submit}
          aria-busy={mutation.isPending}
        >
          {!removing && (
            <>
              <label className="grid gap-2 text-sm font-medium">
                {t('name')}
                <input
                  className="role-input"
                  ref={nameInput}
                  defaultValue={role?.name}
                  maxLength={80}
                  required
                  pattern=".*\S.*"
                />
              </label>
              <fieldset
                className="grid grid-cols-2 gap-2 max-[32rem]:grid-cols-1"
                disabled={mutation.isPending}
              >
                <legend className="mb-2 text-sm font-medium">
                  {t('permissionSet')}
                </legend>
                {allowed.map((permission) => (
                  <label key={permission} className="role-checkbox">
                    <input
                      type="checkbox"
                      checked={selected.includes(permission)}
                      onChange={(event) =>
                        setSelected(
                          event.target.checked
                            ? [...selected, permission]
                            : selected.filter((item) => item !== permission),
                        )
                      }
                    />
                    {t(permission, { nsSeparator: false })}
                  </label>
                ))}
              </fieldset>
            </>
          )}
          {mutation.error && (
            <p role="alert" className="text-sm text-destructive">
              {mutation.error instanceof ApiError &&
              mutation.error.status === 409
                ? t(removing ? 'deleteConflict' : 'saveConflict')
                : t(apiErrorMessage(mutation.error), { ns: 'common' })}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              ref={cancel}
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={close}
            >
              {t('common:cancel')}
            </Button>
            <Button
              type="submit"
              variant={removing ? 'destructive' : 'default'}
              disabled={mutation.isPending}
            >
              {t(removing ? 'delete' : 'save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
