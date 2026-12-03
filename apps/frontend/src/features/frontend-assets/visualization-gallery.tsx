import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import {
  QualityChart,
  type QualityChartKind,
  type QualityChartPoint,
  qualityChartKinds,
} from '@/components/ui/quality-chart'

const releases: QualityChartPoint[] = [
  { id: '1', label: '11/24', passed: 45, failed: 13 },
  { id: '2', label: '11/25', passed: 63, failed: 15 },
  { id: '3', label: '11/26', passed: 68, failed: 11 },
  { id: '4', label: '11/27', passed: 52, failed: 24 },
  { id: '5', label: '11/28', passed: 83, failed: 13 },
  { id: '6', label: '11/29', passed: 77, failed: 8 },
  { id: '7', label: '11/30', passed: 86, failed: 5 },
  { id: '8', label: '12/01', passed: 94, failed: 7 },
  { id: '9', label: '12/02', passed: 87, failed: 10 },
  { id: '10', label: '12/03', passed: 103, failed: 4 },
]
const nightlyRuns = releases.map((point, index) => ({
  ...point,
  passed: 182 + ((index * 37) % 60),
  failed: 12 + ((index * 7) % 25),
}))
const controlClass =
  'min-h-9 rounded-md border bg-background px-2 text-foreground'

export function VisualizationGallery({ assetId }: { assetId?: string }) {
  const { t, i18n } = useTranslation('assetPlayground')
  const initialKind = qualityChartKinds.find(
    (entry) => assetId === `visualization.${entry}`,
  )
  const [kind, setKind] = useState<QualityChartKind>(initialKind ?? 'line')
  const [nightly, setNightly] = useState(false)
  const [shortRange, setShortRange] = useState(false)
  const [state, setState] = useState('normal')
  const [gallery, setGallery] = useState(!initialKind)

  const runs = nightly ? nightlyRuns : releases
  const points = shortRange ? runs.slice(-5) : runs
  const passed = points.reduce((sum, point) => sum + point.passed, 0)
  const failed = points.reduce((sum, point) => sum + point.failed, 0)
  const format = new Intl.NumberFormat(i18n.resolvedLanguage)
  const percent = new Intl.NumberFormat(i18n.resolvedLanguage, {
    style: 'percent',
    maximumFractionDigits: 1,
  })
  const stats = [
    { label: t('total'), value: format.format(passed + failed) },
    { label: t('passRate'), value: percent.format(passed / (passed + failed)) },
    { label: t('failed'), value: format.format(failed) },
  ]

  return (
    <section
      aria-labelledby="visualization-heading"
      className="@container grid min-w-0 gap-4"
    >
      <header>
        <h2 id="visualization-heading" className="text-xl font-semibold">
          {t('dataTitle')}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t('dataDescription')}
        </p>
      </header>
      <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4 text-sm">
        <label className="grid gap-1">
          {t('chartRun')}
          <select
            className={controlClass}
            value={nightly ? 'nightly' : 'release'}
            onChange={(event) => setNightly(event.target.value === 'nightly')}
          >
            <option value="release">{t('release')}</option>
            <option value="nightly">{t('nightly')}</option>
          </select>
        </label>
        <label className="grid gap-1">
          {t('chartPeriod')}
          <select
            className={controlClass}
            value={shortRange ? '5' : '10'}
            onChange={(event) => setShortRange(event.target.value === '5')}
          >
            <option value="10">{t('fullRange')}</option>
            <option value="5">{t('shortRange')}</option>
          </select>
        </label>
        <label className="grid gap-1">
          {t('chartState')}
          <select
            className={controlClass}
            value={state}
            onChange={(event) => setState(event.target.value)}
          >
            <option value="normal">{t('normal')}</option>
            <option value="empty">{t('empty')}</option>
            <option value="error">{t('error')}</option>
          </select>
        </label>
        {(!gallery || state !== 'normal') && (
          <label className="grid gap-1">
            {t('chart')}
            <select
              className={controlClass}
              value={kind}
              onChange={(event) => {
                const selected = qualityChartKinds.find(
                  (item) => item === event.target.value,
                )
                if (selected) setKind(selected)
              }}
            >
              {qualityChartKinds.map((entry) => (
                <option key={entry} value={entry}>
                  {t(`chartNames.${entry}`)}
                </option>
              ))}
            </select>
          </label>
        )}
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setKind('line')
            setNightly(false)
            setShortRange(false)
            setState('normal')
            setGallery(true)
          }}
        >
          {t('reset')}
        </Button>
        <Button
          type="button"
          variant={gallery ? 'secondary' : 'outline'}
          aria-pressed={gallery}
          onClick={() => setGallery(!gallery)}
        >
          {t('chartsOverview')}
        </Button>
      </div>
      {state === 'normal' && (
        <dl className="grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
          {stats.map(({ label, value }) => (
            <div key={label} className="min-w-0 bg-card px-4 py-3">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div className="grid gap-4 @min-[54rem]:grid-cols-2">
        {(gallery && state === 'normal' ? qualityChartKinds : [kind]).map(
          (entry) => (
            <QualityChart
              key={entry}
              label={t(`chartNames.${entry}`)}
              kind={entry}
              points={state === 'normal' ? points : []}
              error={state === 'error' ? t('chartError') : undefined}
            />
          ),
        )}
      </div>
    </section>
  )
}
