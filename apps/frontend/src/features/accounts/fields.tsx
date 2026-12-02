import type { ComponentProps, FormEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useRef, useState } from 'react'

import { ApiError, apiErrorMessage } from '@/api/errors'
import { Button } from '@/components/ui/button'

export function Field({
  label,
  ...input
}: ComponentProps<'input'> & { label: string }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      <input className="role-input" {...input} />
    </label>
  )
}

export function FormError({
  error,
  badCredential,
  mismatch,
}: {
  error: unknown
  badCredential?: string
  mismatch?: string
}) {
  const { t } = useTranslation()
  if (!error && !mismatch) return null
  return (
    <p role="alert" className="text-sm text-destructive">
      {mismatch ||
        (badCredential && error instanceof ApiError && error.status === 400
          ? badCredential
          : t(apiErrorMessage(error)))}
    </p>
  )
}

export function AccountForm({
  children,
  submit,
  action,
  error,
}: {
  children: ReactNode
  submit: (data: FormData, form: HTMLFormElement) => Promise<void>
  action: string
  error?: string
}) {
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<unknown>()
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    const form = event.currentTarget
    const data = new FormData(form)
    busy.current = true
    setPending(true)
    setFailure(undefined)
    try {
      await submit(data, form)
    } catch (error) {
      setFailure(error)
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => void onSubmit(event)}
      aria-busy={pending}
    >
      <fieldset className="grid gap-3" disabled={pending}>
        {children}
      </fieldset>
      <FormError error={failure} badCredential={error} />
      <div>
        <Button type="submit" disabled={pending}>
          {action}
        </Button>
      </div>
    </form>
  )
}
