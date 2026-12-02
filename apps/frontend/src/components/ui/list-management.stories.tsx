import type { Meta, StoryObj } from '@storybook/react-vite'
import { type FormEvent, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from './button'
import { DataTable } from './data-table'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog'
import { EmptyState, ErrorState, LoadingState } from './feedback'

const sampleAccounts = [
  { username: 'casey', displayName: 'Casey Morgan', enabled: true },
  { username: 'robin', displayName: 'Robin Chen', enabled: false },
]
type SampleAccount = (typeof sampleAccounts)[number]
type ListState = 'ready' | 'empty' | 'loading' | 'error'

function EditSampleAccount({
  account,
  save,
}: {
  account: SampleAccount
  save: (account: SampleAccount) => void
}) {
  const { t } = useTranslation(['accounts', 'common'])
  const field = useId()
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [invalid, setInvalid] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const displayName = input.current?.value.trim()
    if (!displayName) {
      setInvalid(true)
      input.current?.focus()
      return
    }
    save({ ...account, displayName })
    setOpen(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setInvalid(false)
        setOpen(nextOpen)
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {t('edit')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('edit')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" noValidate onSubmit={submit}>
          <div className="grid gap-2">
            <label htmlFor={field} className="text-sm font-medium">
              {t('name')}
            </label>
            <input
              id={field}
              className="role-input"
              ref={input}
              defaultValue={account.displayName}
              required
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? `${field}-error` : undefined}
              onChange={() => setInvalid(false)}
            />
            {invalid && (
              <p id={`${field}-error`} className="text-sm text-destructive">
                {t('common:validationError')}
              </p>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">
                {t('common:cancel')}
              </Button>
            </DialogClose>
            <Button type="submit">{t('save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ListManagementFixture({ state }: { state: ListState }) {
  const { t } = useTranslation(['accounts', 'common', 'tasks'])
  const [accounts, setAccounts] = useState(sampleAccounts)
  const [query, setQuery] = useState('')
  const [accountStatus, setAccountStatus] = useState('all')
  const search = query.trim().toLowerCase()
  const rows = accounts.filter((account) => {
    const searchable =
      `${account.username} ${account.displayName}`.toLowerCase()
    return (
      searchable.includes(search) &&
      (accountStatus === 'all' ||
        account.enabled === (accountStatus === 'enabled'))
    )
  })

  return (
    <main className="grid min-w-0 gap-4">
      <header>
        <h1 className="page-title">{t('title')}</h1>
        <p className="page-description">{t('description')}</p>
      </header>
      {state === 'loading' && <LoadingState />}
      {state === 'error' && <ErrorState>{t('common:retryLater')}</ErrorState>}
      {state === 'empty' && <EmptyState />}
      {state === 'ready' && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-medium">
              {t('search')}
              <input
                className="role-input"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <label className="grid gap-2 text-sm font-medium">
              {t('status')}
              <select
                className="role-input"
                value={accountStatus}
                onChange={(event) => setAccountStatus(event.target.value)}
              >
                <option value="all">{t('all')}</option>
                <option value="enabled">{t('enabled')}</option>
                <option value="disabled">{t('disabled')}</option>
              </select>
            </label>
          </div>
          <DataTable
            label={t('title')}
            rows={rows}
            rowKey={(account) => account.username}
            empty={t('empty')}
            columns={[
              {
                key: 'username',
                label: t('username'),
                render: (account) => account.username,
              },
              {
                key: 'displayName',
                label: t('name'),
                render: (account) => account.displayName,
              },
              {
                key: 'status',
                label: t('status'),
                render: (account) =>
                  t(account.enabled ? 'enabled' : 'disabled'),
              },
              {
                key: 'actions',
                label: t('tasks:actions'),
                render: (account) => (
                  <EditSampleAccount
                    account={account}
                    save={(updated) =>
                      setAccounts((current) =>
                        current.map((row) =>
                          row.username === updated.username ? updated : row,
                        ),
                      )
                    }
                  />
                ),
              },
            ]}
          />
        </>
      )}
    </main>
  )
}

const meta = {
  title: 'VERIX/Patterns/List management',
  component: ListManagementFixture,
} satisfies Meta<typeof ListManagementFixture>

export default meta
type Story = StoryObj<typeof meta>

export const Ready: Story = { args: { state: 'ready' } }
export const Loading: Story = { args: { state: 'loading' } }
export const Empty: Story = { args: { state: 'empty' } }
export const Error: Story = { args: { state: 'error' } }
