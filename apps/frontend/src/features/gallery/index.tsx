import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { LocalizationPreview } from '@/components/ui/localization-preview'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const states = ['loading', 'empty', 'error'] as const
const samples = [
  { label: 'canvas', swatch: 'bg-background' },
  { label: 'surface', swatch: 'bg-card' },
  { label: 'foreground', swatch: 'bg-foreground' },
  { label: 'brandAccent', swatch: 'bg-brand' },
] as const

export function ComponentGallery() {
  const { t } = useTranslation(['gallery', 'workbench'])
  const [state, setState] = useState<(typeof states)[number]>('empty')

  return (
    <div className="page page-layout-reading">
      <h1 className="page-title">{t('workbench:components')}</h1>
      <p className="page-description">{t('description')}</p>
      <div className="page-section page-stack">
        <section
          className="page-card rounded-lg border bg-card"
          aria-labelledby="actions-title"
        >
          <h2 id="actions-title" className="section-title">
            {t('actions')}
          </h2>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setState('loading')}>{t('primary')}</Button>
            <Button variant="outline" onClick={() => setState('empty')}>
              {t('outline')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => toast.success(t('toastReady'))}
            >
              {t('toast')}
            </Button>
          </div>
        </section>

        <section
          className="page-card rounded-lg border bg-card"
          aria-labelledby="feedback-title"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="feedback-title" className="section-title">
              {t('feedback')}
            </h2>
            <ToggleGroup
              type="single"
              value={state}
              onValueChange={(value) => {
                const selected = states.find((option) => option === value)
                if (selected) setState(selected)
              }}
              variant="outline"
              aria-label={t('preview')}
            >
              {states.map((option) => (
                <ToggleGroupItem key={option} value={option}>
                  {t(option)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          {state === 'loading' ? (
            <LoadingState />
          ) : state === 'empty' ? (
            <EmptyState />
          ) : (
            <ErrorState title={t('previewUnavailable')}>
              {t('selectAnother')}
            </ErrorState>
          )}
        </section>

        <section
          className="page-card rounded-lg border bg-card"
          aria-labelledby="tokens-title"
        >
          <h2 id="tokens-title" className="section-title">
            {t('tokens')}
          </h2>
          <ul className="token-grid grid gap-3">
            {samples.map(({ label, swatch }) => (
              <li key={label} className="min-w-0 text-sm font-medium">
                <span
                  aria-hidden="true"
                  className={`mb-2 block h-10 rounded-md border ${swatch}`}
                />
                {t(label)}
              </li>
            ))}
          </ul>
        </section>
        <LocalizationPreview />
      </div>
    </div>
  )
}
