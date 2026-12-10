import { useMemo, useState } from 'react'
import { Activity, RefreshCw } from 'lucide-react'

import { Button, EmptyState, Skeleton } from '@/design-system'

import type { TaskSummary } from './api'
import styles from './home-page.module.css'

type DayPoint = {
  key: string
  label: string
  total: number
  done: number
}

function localDayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function buildSeries(tasks: TaskSummary[], days: 7 | 14): DayPoint[] {
  const buckets = new Map<string, DayPoint>()
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(today)
    date.setDate(today.getDate() - offset)
    const key = localDayKey(date)
    const label = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    buckets.set(key, { key, label, total: 0, done: 0 })
  }

  for (const task of tasks) {
    const updated = new Date(task.updated_at)
    if (Number.isNaN(updated.getTime())) continue
    const bucket = buckets.get(localDayKey(updated))
    if (!bucket) continue
    bucket.total += 1
    if (task.status === 'succeeded') bucket.done += 1
  }

  return Array.from(buckets.values())
}

export function TaskActivityChart({
  tasks,
  loading,
  failed,
  onRetry,
}: {
  tasks: TaskSummary[]
  loading: boolean
  failed: boolean
  onRetry: () => void
}) {
  const [days, setDays] = useState<7 | 14>(7)
  const [hovered, setHovered] = useState<number | null>(null)

  const points = useMemo(() => buildSeries(tasks, days), [tasks, days])
  const sumTotal = useMemo(
    () => points.reduce((acc, item) => acc + item.total, 0),
    [points],
  )
  const sumDone = useMemo(
    () => points.reduce((acc, item) => acc + item.done, 0),
    [points],
  )

  if (loading && tasks.length === 0) {
    return (
      <div className={styles.chartLoading}>
        <Skeleton height={210} />
      </div>
    )
  }

  if (failed) {
    return (
      <EmptyState
        size="compact"
        icon={Activity}
        title="任务趋势暂不可用"
        action={
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={RefreshCw}
            onClick={onRetry}
          >
            重试
          </Button>
        }
      />
    )
  }

  const width = 800
  const height = 200
  const padL = 10
  const padR = 10
  const padT = 14
  const padB = 8
  const cw = width - padL - padR
  const ch = height - padT - padB
  const maxVal = Math.max(...points.map((p) => p.total), 4)
  const step = points.length > 1 ? cw / (points.length - 1) : cw

  const coords = points.map((p, index) => ({
    ...p,
    x: padL + index * step,
    y: padT + ch - (p.total / maxVal) * ch,
    xPct: ((padL + index * step) / width) * 100,
    yPct: ((padT + ch - (p.total / maxVal) * ch) / height) * 100,
    doneH: (p.done / maxVal) * ch,
  }))

  const first = coords[0]
  const last = coords[coords.length - 1]
  let linePath = first ? `M ${first.x} ${first.y}` : ''
  for (let i = 0; i < coords.length - 1; i += 1) {
    const curr = coords[i]
    const next = coords[i + 1]
    if (!curr || !next) continue
    const xc = (curr.x + next.x) / 2
    linePath += ` C ${xc} ${curr.y}, ${xc} ${next.y}, ${next.x} ${next.y}`
  }
  const areaPath =
    first && last
      ? `${linePath} L ${last.x} ${padT + ch} L ${first.x} ${padT + ch} Z`
      : ''

  const barW = days === 7 ? 20 : 12
  const activePoint = hovered !== null ? coords[hovered] : null
  const yTicks = [0, 1, 2, 3, 4].map((g) => Math.round(maxVal * (1 - g / 4)))

  return (
    <div className={styles.chartWrap}>
      <div className={styles.chartControls}>
        <div className={styles.seg} role="group" aria-label="统计范围">
          <button
            type="button"
            className={[styles.segBtn, days === 7 ? styles.segActive : '']
              .filter(Boolean)
              .join(' ')}
            aria-pressed={days === 7}
            onClick={() => setDays(7)}
          >
            近 7 天
          </button>
          <button
            type="button"
            className={[styles.segBtn, days === 14 ? styles.segActive : '']
              .filter(Boolean)
              .join(' ')}
            aria-pressed={days === 14}
            onClick={() => setDays(14)}
          >
            近 14 天
          </button>
        </div>
      </div>

      <div className={styles.chartPlot}>
        <div className={styles.chartYAxis} aria-hidden="true">
          {yTicks.map((tick, index) => (
            <span key={index}>{tick}</span>
          ))}
        </div>

        <div className={styles.chartCanvas}>
          <div className={styles.chartStage}>
            {activePoint ? (
              <div
                className={styles.chartTip}
                style={{
                  left: `${activePoint.xPct}%`,
                  top: `${activePoint.yPct}%`,
                }}
                role="status"
              >
                <div className={styles.tipDate}>{activePoint.label}</div>
                <div className={styles.tipVals}>
                  更新 <strong>{activePoint.total}</strong> · 完成{' '}
                  <strong>{activePoint.done}</strong>
                </div>
              </div>
            ) : null}

            <svg
              className={styles.chartSvg}
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
              role="img"
              aria-label={`近 ${days} 天任务活动趋势，共 ${sumTotal} 次更新，${sumDone} 次已完成`}
            >
              <defs>
                <linearGradient id="vxCobaltArea" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--vx-color-cobalt)"
                    stopOpacity="0.18"
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--vx-color-cobalt)"
                    stopOpacity="0.01"
                  />
                </linearGradient>
              </defs>

              {[0, 1, 2, 3, 4].map((g) => {
                const gy = padT + (ch / 4) * g
                return (
                  <line
                    key={g}
                    x1={padL}
                    y1={gy}
                    x2={width - padR}
                    y2={gy}
                    stroke="var(--vx-color-border-subtle)"
                    strokeDasharray={g === 4 ? undefined : '3 4'}
                    vectorEffect="non-scaling-stroke"
                  />
                )
              })}

              {coords.map((p) => (
                <rect
                  key={`bar-${p.key}`}
                  x={p.x - barW / 2}
                  y={padT + ch - p.doneH}
                  width={barW}
                  height={p.doneH}
                  rx="4"
                  fill="var(--vx-color-viridian)"
                  opacity="0.24"
                />
              ))}

              <path d={areaPath} fill="url(#vxCobaltArea)" />
              <path
                d={linePath}
                fill="none"
                stroke="var(--vx-color-cobalt)"
                strokeWidth="2.5"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            <div className={styles.chartDotsLayer}>
              {coords.map((p, index) => (
                <button
                  key={p.key}
                  type="button"
                  className={[
                    styles.chartDotBtn,
                    hovered === index ? styles.chartDotActive : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{ left: `${p.xPct}%`, top: `${p.yPct}%` }}
                  aria-label={`${p.label}：更新 ${p.total}，完成 ${p.done}`}
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(index)}
                  onBlur={() => setHovered(null)}
                />
              ))}
            </div>
          </div>

          <div className={styles.chartXAxis} aria-hidden="true">
            {coords.map((p, index) => (
              <span
                key={p.key}
                style={{
                  opacity:
                    days === 7 || index % 2 === 0 || index === coords.length - 1
                      ? 1
                      : 0,
                }}
              >
                {p.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.chartFoot}>
        <div className={styles.legend}>
          <span className={styles.legendItem}>
            <span className={[styles.swatch, styles.swatchCobalt].join(' ')} />
            任务更新
          </span>
          <span className={styles.legendItem}>
            <span
              className={[styles.swatch, styles.swatchViridian].join(' ')}
            />
            其中已完成
          </span>
        </div>
        <span className={styles.chartSummary}>
          共 {sumTotal} 次 · 完成 {sumDone}
        </span>
      </div>
    </div>
  )
}
