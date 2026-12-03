import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'
import { Alert, AlertTitle } from '@/components/ui/alert'

export function TaskDemo() {
  const { t } = useTranslation('frontendAssets')
  const [name, setName] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [failure, setFailure] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState<'idle' | 'running' | 'done'>('idle')
  const running = status === 'running'
  useEffect(() => {
    if (!running) return
    const timer = window.setTimeout(() => {
      const next = progress + 20
      setProgress(next)
      if (next >= 100) setStatus('done')
    }, 250)
    return () => window.clearTimeout(timer)
  }, [progress, running])

  return (
    <section className="grid gap-4 border-t pt-5">
      <h3 className="font-semibold">{t('taskDemo')}</h3>
      <form
        className="grid max-w-md gap-3"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          const missing = !name.trim()
          setInvalid(missing)
          if (missing) return
          setProgress(0)
          setStatus('running')
        }}
      >
        <label className="grid gap-1 text-sm">
          {t('taskName')}
          <input
            value={name}
            disabled={running}
            className="h-9 rounded-md border bg-background px-3"
            required
            aria-invalid={invalid}
            aria-describedby={invalid ? 'task-demo-error' : undefined}
            onChange={(event) => {
              setName(event.target.value)
              setInvalid(false)
            }}
          />
        </label>
        {invalid && (
          <p
            id="task-demo-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {t('taskRequired')}
          </p>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={failure}
            disabled={running}
            onChange={(event) => {
              setFailure(event.target.checked)
              setStatus('idle')
            }}
          />
          {t('taskFailSwitch')}
        </label>
        <Button
          type="submit"
          size="sm"
          className="justify-self-start"
          disabled={running}
        >
          {t('taskRun')}
        </Button>
      </form>
      {running && (
        <progress
          className="w-full max-w-md"
          aria-label={t('taskProgress')}
          value={progress}
          max={100}
        />
      )}
      {status === 'done' &&
        (failure ? (
          <ErrorState>{t('taskFailure')}</ErrorState>
        ) : (
          <Alert role="status">
            <AlertTitle>{t('taskSuccess')}</AlertTitle>
          </Alert>
        ))}
    </section>
  )
}
