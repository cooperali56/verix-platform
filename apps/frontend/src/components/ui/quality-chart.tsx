import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { DataTable } from './data-table'
import { EmptyState, ErrorState } from './feedback'

export const qualityChartKinds = [
  'line',
  'area',
  'bar',
  'stacked',
  'donut',
  'heatmap',
  'sparkline',
  'scatter',
] as const

export type QualityChartKind = (typeof qualityChartKinds)[number]
export type QualityChartPoint = {
  id: string
  label: string
  passed: number
  failed: number
}

const plot = { left: 42, top: 12, width: 510, height: 160 }
const bottom = plot.top + plot.height
const tracks = [
  { key: 'passed', fill: 'fill-success', stroke: 'stroke-success' },
  { key: 'failed', fill: 'fill-destructive', stroke: 'stroke-destructive' },
] as const

function ChartPlot({
  kind,
  points,
  activeId,
}: {
  kind: Exclude<QualityChartKind, 'donut' | 'heatmap'>
  points: readonly QualityChartPoint[]
  activeId: string
}) {
  const sparkline = kind === 'sparkline'
  const interval = plot.width / points.length
  const band = Math.min(interval * 0.7, 32)
  const quantity = Math.max(
    1,
    ...points.map(({ passed, failed }) =>
      kind === 'stacked' ? passed + failed : Math.max(passed, failed),
    ),
  )
  const step = Math.max(1, Math.ceil(quantity / 4))
  const y = (value: number) => bottom - (value / (step * 4)) * plot.height
  const maxPasses = Math.max(1, ...points.map(({ passed }) => passed))
  const x = (index: number) => {
    const point = points[index]
    if (kind === 'scatter' && point)
      return plot.left + (point.passed / maxPasses) * (plot.width - 8)
    return plot.left + (index + 0.5) * interval
  }

  return (
    <svg
      aria-hidden="true"
      viewBox={sparkline ? '35 20 524 152' : '0 0 560 202'}
      className={sparkline ? 'h-28 w-full' : 'w-full'}
    >
      {!sparkline &&
        [0, 1, 2, 3, 4].map((tick) => (
          <g key={tick}>
            <line
              x1={plot.left}
              x2={plot.left + plot.width}
              y1={y(tick * step)}
              y2={y(tick * step)}
              className="stroke-border"
            />
            <text
              x={plot.left - 8}
              y={y(tick * step)}
              dominantBaseline="middle"
              textAnchor="end"
              className="fill-muted-foreground font-mono text-[12px]"
            >
              {tick * step}
            </text>
          </g>
        ))}
      {(kind === 'line' || kind === 'area' || sparkline) &&
        tracks.map(({ key, fill, stroke }) => {
          const vertices = points
            .map((point, index) => `${x(index)},${y(point[key])}`)
            .join(' ')
          return (
            <g key={key}>
              {kind === 'area' && (
                <polygon
                  points={`${x(0)},${bottom} ${vertices} ${x(points.length - 1)},${bottom}`}
                  className={`${fill} opacity-20`}
                />
              )}
              <polyline
                points={vertices}
                className={`${stroke} fill-none`}
                strokeWidth="2"
              />
              {points.map((point, index) => (
                <circle
                  key={point.id}
                  cx={x(index)}
                  cy={y(point[key])}
                  r={point.id === activeId ? 5 : 2.5}
                  className={fill}
                />
              ))}
            </g>
          )
        })}
      {kind === 'scatter' &&
        points.map((point, index) => (
          <circle
            key={point.id}
            cx={x(index)}
            cy={y(point.failed)}
            r={point.id === activeId ? 6 : 4}
            className="fill-destructive"
          />
        ))}
      {(kind === 'bar' || kind === 'stacked') &&
        points.map((point, index) => (
          <g key={point.id} opacity={point.id === activeId ? 1 : 0.78}>
            <rect
              x={x(index) - band / 2}
              y={y(point.passed)}
              width={kind === 'stacked' ? band : band / 2 - 1}
              height={bottom - y(point.passed)}
              rx="2"
              className="fill-success"
            />
            <rect
              x={kind === 'stacked' ? x(index) - band / 2 : x(index) + 1}
              y={
                kind === 'stacked'
                  ? y(point.passed + point.failed)
                  : y(point.failed)
              }
              width={kind === 'stacked' ? band : band / 2 - 1}
              height={bottom - y(point.failed)}
              rx="2"
              className="fill-destructive"
            />
          </g>
        ))}
      {kind === 'scatter' &&
        [0, 1, 2, 3, 4].map((tick) => (
          <text
            key={tick}
            x={plot.left + ((plot.width - 8) * tick) / 4}
            y={bottom + 22}
            textAnchor="middle"
            className="fill-muted-foreground font-mono text-[11px]"
          >
            {Math.round((maxPasses * tick) / 4)}
          </text>
        ))}
      {!sparkline &&
        kind !== 'scatter' &&
        points.map(
          ({ id, label }, index) =>
            (index === 0 || index === points.length - 1 || index % 2 === 0) && (
              <text
                key={id}
                x={x(index)}
                y={bottom + 22}
                textAnchor="middle"
                className="fill-muted-foreground font-mono text-[11px]"
              >
                {label}
              </text>
            ),
        )}
    </svg>
  )
}

export function QualityChart({
  label,
  kind = 'line',
  points,
  error,
}: {
  label: string
  kind?: QualityChartKind
  points: readonly QualityChartPoint[]
  error?: string
}) {
  const { t, i18n } = useTranslation('assetPlayground')
  const id = useId()
  const [activeId, setActiveId] = useState<string>()
  const active = points.find((point) => point.id === activeId) ?? points.at(-1)
  if (error) return <ErrorState title={label}>{error}</ErrorState>
  if (!active) return <EmptyState title={label} description={t('chartEmpty')} />

  const format = new Intl.NumberFormat(i18n.resolvedLanguage)
  const total = active.passed + active.failed
  const passShare = total ? (100 * active.passed) / total : 0
  const max = Math.max(1, ...points.map((point) => point.passed + point.failed))

  return (
    <figure
      className="min-w-0 rounded-lg border bg-card px-4 py-3 sm:p-5"
      aria-labelledby={id}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b pb-3">
        <figcaption id={id} className="font-medium">
          {label}
        </figcaption>
        <ul className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
          {tracks.map(({ key }) => (
            <li key={key} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`size-2 rounded-sm ${key === 'passed' ? 'bg-success' : 'bg-destructive'}`}
              />
              {t(key)}
            </li>
          ))}
        </ul>
      </div>
      <div className="py-4">
        {kind === 'donut' ? (
          <div className="grid place-items-center" aria-hidden="true">
            <div
              className="grid size-32 place-items-center rounded-full"
              style={{
                background: total
                  ? `conic-gradient(var(--success) 0 ${passShare}%, var(--destructive) ${passShare}% 100%)`
                  : 'var(--border)',
              }}
            >
              <div className="grid size-23 place-items-center rounded-full bg-card font-mono text-2xl">
                {format.format(total)}
              </div>
            </div>
          </div>
        ) : kind === 'heatmap' ? (
          <div aria-hidden="true" className="grid gap-2 py-4">
            {tracks.map(({ key }) => (
              <div
                key={key}
                className="grid gap-1"
                style={{
                  gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))`,
                }}
              >
                {points.map((point) => (
                  <span
                    key={point.id}
                    className={`h-8 rounded-sm border ${key === 'passed' ? 'bg-success' : 'bg-destructive'}`}
                    style={{ opacity: Math.max(0.12, point[key] / max) }}
                  />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <>
            <ChartPlot kind={kind} points={points} activeId={active.id} />
            {kind === 'scatter' && (
              <p className="text-center text-xs text-muted-foreground">
                {t('scatterAxis')}
              </p>
            )}
          </>
        )}
      </div>
      <label className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        {t('testDate')}
        <select
          className="rounded-md border bg-background px-2 py-1 text-foreground"
          value={active.id}
          onChange={(event) => setActiveId(event.target.value)}
        >
          {points.map(({ id: key, label: pointLabel }) => (
            <option value={key} key={key}>
              {pointLabel}
            </option>
          ))}
        </select>
      </label>
      <p
        className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm"
        aria-live="polite"
      >
        {tracks.map(({ key }) => (
          <span key={key}>
            {t(key)}{' '}
            <strong className="font-mono tabular-nums">
              {format.format(active[key])}
            </strong>
          </span>
        ))}
      </p>
      <details className="mt-3 border-t pt-2 text-sm">
        <summary className="cursor-pointer py-1 font-medium">
          {t('chartData')}
        </summary>
        <DataTable
          label={label}
          rows={[...points]}
          rowKey={(row) => row.id}
          empty={t('chartEmpty')}
          columns={[
            { key: 'label', label: t('testDate'), render: (row) => row.label },
            ...tracks.map(({ key }) => ({
              key,
              label: t(key),
              render: (row: QualityChartPoint) => format.format(row[key]),
            })),
          ]}
        />
      </details>
    </figure>
  )
}
