import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { apiClient } from '@/api/client'
import { apiErrorMessage } from '@/api/errors'
import { Button } from '@/components/ui/button'
import { ErrorState, LoadingState } from '@/components/ui/feedback'
import { syncPrincipal } from '@/features/auth'

import { membersQuery, type Member, type Role } from './queries'
import { useRoleName } from './role-name'

export function MemberEditor({
  member,
  roles,
}: {
  member: Pick<Member, 'id' | 'roles'>
  roles: Role[]
}) {
  const { t } = useTranslation(['roles', 'common'])
  const roleName = useRoleName()
  const queryClient = useQueryClient()
  const [assigned, setAssigned] = useState(member.roles)
  const mutation = useMutation({
    mutationFn: async () => {
      await apiClient.put(`/identity/members/${member.id}/roles`, {
        roles: assigned,
      })
    },
    onSuccess: async () => {
      toast.success(t('savedMembership'))
      await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: membersQuery.queryKey }),
        syncPrincipal(),
        queryClient.invalidateQueries({ queryKey: ['identity', 'users'] }),
      ])
    },
  })
  const unchanged =
    assigned.length === member.roles.length &&
    assigned.every((id) => member.roles.includes(id))

  return (
    <div className="grid gap-3">
      <fieldset className="flex flex-wrap gap-2" disabled={mutation.isPending}>
        <legend className="sr-only">{t('catalog')}</legend>
        {roles.map((role) => (
          <label className="role-checkbox" key={role.id}>
            <input
              type="checkbox"
              checked={assigned.includes(role.id)}
              onChange={(event) =>
                setAssigned(
                  event.target.checked
                    ? [...assigned, role.id]
                    : assigned.filter((id) => id !== role.id),
                )
              }
            />
            {roleName(role)}
          </label>
        ))}
      </fieldset>
      {mutation.error && (
        <p className="text-sm text-destructive" role="alert">
          {t(apiErrorMessage(mutation.error), { ns: 'common' })}
        </p>
      )}
      <div>
        <Button
          type="button"
          size="sm"
          disabled={unchanged || mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {t('save')}
        </Button>
      </div>
    </div>
  )
}

export function MemberAssignment({ roles }: { roles: Role[] }) {
  const { t } = useTranslation(['roles', 'common'])
  const [selected, setSelected] = useState('')
  const members = useQuery(membersQuery)
  const member = members.data?.find((item) => item.id === selected)
  return (
    <section
      className="grid gap-4 rounded-lg border bg-card p-4"
      aria-labelledby="role-members"
    >
      <div>
        <h2 id="role-members" className="section-title">
          {t('members')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('membersDescription')}
        </p>
      </div>
      {members.isPending ? (
        <LoadingState />
      ) : members.isError ? (
        <ErrorState>
          {t(apiErrorMessage(members.error), { ns: 'common' })}
        </ErrorState>
      ) : (
        <>
          <label className="grid max-w-sm gap-2 text-sm font-medium">
            {t('selectMember')}
            <select
              className="role-input"
              value={selected}
              onChange={(event) => setSelected(event.target.value)}
            >
              <option value="">{t('chooseMember')}</option>
              {members.data.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.username}
                </option>
              ))}
            </select>
          </label>
          {member && (
            <MemberEditor
              key={`${member.id}:${member.roles.join(',')}`}
              member={member}
              roles={roles}
            />
          )}
        </>
      )}
    </section>
  )
}
