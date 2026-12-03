import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'

const exampleSuites = [
  { id: 'signin', name: 'Sign-in' },
  { id: 'search', name: 'Search' },
  { id: 'payments', name: 'Payments' },
]
type Suite = (typeof exampleSuites)[number]

function BatchEditor() {
  const { t } = useTranslation('assetPlayground')
  const [history, setHistory] = useState([exampleSuites])
  const [step, setStep] = useState(0)
  const [selection, setSelection] = useState<string[]>([])
  const [filter, setFilter] = useState('')
  const [editing, setEditing] = useState<string>()
  const [showValidation, setShowValidation] = useState(false)
  const rows = history[step] ?? exampleSuites
  const visible = rows.filter((row) =>
    row.name.toLowerCase().includes(filter.trim().toLowerCase()),
  )
  const selected = rows.filter((row) => selection.includes(row.id))

  function commit(next: Suite[]) {
    setHistory([...history.slice(0, step + 1), next])
    setStep(step + 1)
    setSelection([])
    setEditing(undefined)
  }

  function undoRedo(direction: -1 | 1) {
    setStep(step + direction)
    setSelection([])
    setEditing(undefined)
  }

  return (
    <section className="grid min-w-0 content-start gap-4 rounded-lg border bg-card p-4">
      <h3 className="font-semibold">{t('batchTitle')}</h3>
      <div className="flex flex-wrap items-center gap-2">
        <label className="grid gap-1 text-xs text-muted-foreground">
          {t('filter')}
          <input
            className="min-h-9 rounded-md border bg-background px-2 text-sm text-foreground"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-end"
          disabled={!visible.length}
          onClick={() => setSelection(visible.map(({ id }) => id))}
        >
          {t('selectAll')}
        </Button>
      </div>
      <DataTable
        label={t('batchTitle')}
        rows={visible}
        rowKey={(row) => row.id}
        empty={t('nothing')}
        columns={[
          {
            key: 'select',
            label: t('selected', { count: selected.length }),
            render: (row) => (
              <input
                type="checkbox"
                aria-label={t('selectRow', { label: row.name })}
                checked={selection.includes(row.id)}
                onChange={(event) =>
                  setSelection(
                    event.target.checked
                      ? [...selection, row.id]
                      : selection.filter((id) => id !== row.id),
                  )
                }
              />
            ),
          },
          { key: 'name', label: t('suite'), render: (row) => row.name },
          {
            key: 'actions',
            label: t('actions'),
            render: (row) => (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={t('editLabel', { label: row.name })}
                onClick={() => {
                  setShowValidation(false)
                  setEditing(row.id)
                }}
              >
                {t('edit')}
              </Button>
            ),
          },
        ]}
      />
      {editing && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            const name = String(
              new FormData(event.currentTarget).get('suite') ?? '',
            ).trim()
            if (!name) {
              setShowValidation(true)
              return
            }
            commit(
              rows.map((row) => (row.id === editing ? { ...row, name } : row)),
            )
          }}
        >
          <label className="grid gap-1 text-sm">
            {t('suite')}
            <input
              name="suite"
              key={editing}
              defaultValue={rows.find(({ id }) => id === editing)?.name}
              aria-invalid={showValidation}
              className="min-h-9 rounded-md border bg-background px-2"
            />
          </label>
          <Button type="submit" size="sm">
            {t('save')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setEditing(undefined)}
          >
            {t('cancel')}
          </Button>
          {showValidation && (
            <p role="alert" className="text-sm text-destructive">
              {t('nameRequired')}
            </p>
          )}
        </form>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!selected.length}
          onClick={() =>
            commit(rows.filter((row) => !selection.includes(row.id)))
          }
        >
          {t('archive')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={step === 0}
          onClick={() => undoRedo(-1)}
        >
          {t('undo')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={step === history.length - 1}
          onClick={() => undoRedo(1)}
        >
          {t('redo')}
        </Button>
      </div>
    </section>
  )
}

function StreamingResponse() {
  const { t } = useTranslation('assetPlayground')
  const lines = t('streamLines', { returnObjects: true })
  const [count, setCount] = useState(0)
  const [status, setStatus] = useState<
    'streamIdle' | 'streamRunning' | 'streamStopped'
  >('streamIdle')
  const running = status === 'streamRunning'
  const completed = running && count >= lines.length
  const pending = running && !completed

  useEffect(() => {
    if (!pending) return
    const id = window.setTimeout(() => setCount((current) => current + 1), 750)
    return () => window.clearTimeout(id)
  }, [pending, count])

  return (
    <section className="grid min-w-0 content-start gap-4 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{t('streamTitle')}</h3>
        <span role="status" className="text-xs text-muted-foreground">
          {t(completed ? 'streamDone' : status)}
        </span>
      </div>
      <div
        aria-live="polite"
        className="min-h-36 space-y-3 rounded-lg border bg-background p-4 text-sm leading-6"
      >
        {lines.slice(0, count).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          disabled={pending}
          onClick={() => {
            setCount(0)
            setStatus('streamRunning')
          }}
        >
          {t('streamStart')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!pending}
          onClick={() => setStatus('streamStopped')}
        >
          {t('streamStop')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={count === 0 && status === 'streamIdle'}
          onClick={() => {
            setCount(0)
            setStatus('streamIdle')
          }}
        >
          {t('streamClear')}
        </Button>
      </div>
    </section>
  )
}

function ReorderList() {
  const { t } = useTranslation('assetPlayground')
  const [rows, setRows] = useState(exampleSuites)

  function move(id: string, to: number) {
    const from = rows.findIndex((row) => row.id === id)
    const row = rows[from]
    if (!row || to < 0 || to >= rows.length || from === to) return
    const next = rows.filter((item) => item.id !== id)
    next.splice(to, 0, row)
    setRows(next)
  }

  return (
    <section
      className="grid content-start gap-3 rounded-lg border bg-card p-4"
      aria-label={t('reorderTitle')}
    >
      <h3 className="font-semibold">{t('reorderTitle')}</h3>
      <p className="text-sm text-muted-foreground">{t('reorderDescription')}</p>
      <ol className="divide-y overflow-hidden rounded-md border bg-background">
        {rows.map((row, index) => (
          <li
            key={row.id}
            className="flex min-h-11 items-center gap-2 px-2"
            draggable
            onDragStart={(event) => {
              event.dataTransfer.setData('text/plain', row.id)
              event.dataTransfer.effectAllowed = 'move'
            }}
            onDragOver={(event) => {
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
            }}
            onDrop={(event) => {
              event.preventDefault()
              move(event.dataTransfer.getData('text/plain'), index)
            }}
          >
            <GripVertical
              aria-hidden
              className="size-4 cursor-grab text-muted-foreground"
            />
            <span className="flex-1 text-sm">{row.name}</span>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={t('moveUp', { label: row.name })}
              disabled={index === 0}
              onClick={() => move(row.id, index - 1)}
            >
              <ArrowUp aria-hidden className="size-4" />
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={t('moveDown', { label: row.name })}
              disabled={index === rows.length - 1}
              onClick={() => move(row.id, index + 1)}
            >
              <ArrowDown aria-hidden className="size-4" />
            </Button>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function PatternGallery() {
  const { t } = useTranslation('assetPlayground')
  return (
    <section
      className="@container grid gap-4"
      aria-labelledby="playground-patterns-heading"
    >
      <header>
        <h2 id="playground-patterns-heading" className="text-xl font-semibold">
          {t('patternsTitle')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('patternsDescription')}
        </p>
      </header>
      <div className="grid min-w-0 gap-4 @min-[60rem]:grid-cols-2">
        <BatchEditor />
        <StreamingResponse />
        <ReorderList />
      </div>
    </section>
  )
}
