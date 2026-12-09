import { Activity, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Button, Skeleton } from '@/design-system'

import type { TaskSummary } from './api'
import styles from './home-page.module.css'

const DAY = 86_400_000
const monthDay = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
})

type Bucket = {
  key: string
  label: string
  total: number
  completed: number
}

const RANGES = [7, 14] as const
type Range = (typeof RANGES)[number]

function dayKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function buildBuckets(tasks: TaskSummary[], days: Range): Bucket[] {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const buckets: Bucket[] = []
  const byKey = new Map<string, Bucket>()

  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date(today.getTime() - index * DAY)
    const bucket: Bucket = {
      key: dayKey(date),
      label: monthDay.format(date),
      total: 0,
      completed: 0,
    }
    buckets.push(bucket)
    byKey.set(bucket.key, bucket)
  }

  for (const task of tasks) {
    const updated = new Date(task.updated_at)
    if (Number.isNaN(updated.getTime())) continue
    updated.setHours(0, 0, 0, 0)
    const bucket = byKey.get(dayKey(updated))
    if (!bucket) continue
    bucket.total += 1
    if (task.status === 'succeeded') bucket.completed += 1
  }

  return buckets
}

function linePath(
  values: number[],
  x: (index: number) => number,
  y: (value: number) => number,
): string {
  return values
    .map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index)} ${y(value)}`)
    .join(' ')
}

export function TaskActivityChart({
  tasks,
  loading,
  failed,
  stale,
  onRetry,
}: {
  tasks: TaskSummary[]
  loading: boolean
  failed: boolean
  stale: boolean
  onRetry: () => void
}) {
  const [range, setRange] = useState<Range>(7)
  const [activePoint, setActivePoint] = useState<number | null>(null)
  const buckets = useMemo(() => buildBuckets(tasks, range), [range, tasks])
  const total = buckets.reduce((sum, bucket) => sum + bucket.total, 0)
  const completed = buckets.reduce((sum, bucket) => sum + bucket.completed, 0)
  const max = Math.max(1, ...buckets.map((bucket) => bucket.total))
  const hasData = total > 0
  const chartWidth = 620
  const chartHeight = 160
  const x0 = 30
  const x1 = 610
  const y0 = 12
  const y1 = 118
  const x = (index: number) =>
    x0 + ((x1 - x0) * index) / Math.max(1, buckets.length - 1)
  const y = (value: number) => y1 - (value / max) * (y1 - y0)
  const totalValues = buckets.map((bucket) => bucket.total)
  const completedValues = buckets.map((bucket) => bucket.completed)
  const area = `${linePath(totalValues, x, y)} L${x(buckets.length - 1)} ${y1} L${x(0)} ${y1} Z`
  const ticks = [...new Set([0, Math.ceil(max / 2), max])]
  const activeBucket = activePoint === null ? null : buckets[activePoint]

  return (
    <div className={styles.trend}>
      <div className={styles.trendToolbar}>
        <div className={styles.trendMetrics}>
          <div>
            <p className={styles.trendLabel}>任务更新 · 个</p>
            {loading && !tasks.length ? (
              <Skeleton width={90} height={44} />
            ) : (
              <strong className={styles.trendValue}>
                {failed && !tasks.length ? '—' : total}
              </strong>
            )}
            <p className={styles.trendHint}>
              {failed && !tasks.length
                ? '任务数据暂不可用'
                : `近 ${range} 天有更新的任务`}
            </p>
          </div>
          <div className={styles.trendAside}>
            <strong>{failed && !tasks.length ? '—' : completed}</strong>
            <span>其中已完成</span>
          </div>
        </div>
        <div
          className={styles.rangeGroup}
          role="group"
          aria-label="任务趋势时间范围"
        >
          {RANGES.map((value) => (
            <button
              key={value}
              type="button"
              className={styles.rangeButton}
              aria-pressed={range === value}
              onClick={() => {
                setRange(value)
                setActivePoint(null)
              }}
            >
              {value} 天
            </button>
          ))}
        </div>
      </div>

      {stale ? (
        <p className={styles.trendStale}>
          刷新失败，显示上次任务数据。
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={RefreshCw}
            onClick={onRetry}
          >
            重试
          </Button>
        </p>
      ) : null}

      {loading && !tasks.length ? (
        <div className={styles.chartEmpty}>
          <Skeleton lines={3} />
        </div>
      ) : failed && !tasks.length ? (
        <div className={styles.chartEmpty}>
          <Activity size={24} aria-hidden="true" />
          <span>任务趋势暂不可用</span>
          <Button variant="ghost" size="sm" onClick={onRetry}>
            重试
          </Button>
        </div>
      ) : !hasData ? (
        <div className={styles.chartEmpty}>
          <Activity size={24} aria-hidden="true" />
          <span>近 {range} 天暂无任务更新</span>
        </div>
      ) : (
        <div className={styles.chartWrap}>
          <svg
            className={styles.chartSvg}
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="group"
            aria-label={`近 ${range} 天任务更新趋势，单位个；共 ${total} 个任务更新，其中已完成 ${completed} 个`}
          >
            <defs>
              <linearGradient id="task-area" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" className={styles.areaStart} />
                <stop offset="100%" className={styles.areaEnd} />
              </linearGradient>
            </defs>
            {ticks.map((tick) => (
              <g key={tick}>
                <path
                  d={`M${x0} ${y(tick)}H${x1}`}
                  className={styles.chartGrid}
                />
                <text x="2" y={y(tick) + 3} className={styles.chartAxisLabel}>
                  {tick}
                </text>
              </g>
            ))}
            <path d={area} fill="url(#task-area)" />
            <path
              d={linePath(totalValues, x, y)}
              className={styles.chartTotalLine}
            />
            <path
              d={linePath(completedValues, x, y)}
              className={styles.chartCompletedLine}
            />
            {buckets.map((bucket, index) => (
              <g key={bucket.key}>
                <circle
                  cx={x(index)}
                  cy={y(bucket.total)}
                  r="3"
                  className={styles.chartTotalDot}
                />
                <circle
                  cx={x(index)}
                  cy={y(bucket.completed)}
                  r="2.2"
                  className={styles.chartCompletedDot}
                />
                <rect
                  x={x(index) - 12}
                  y={y0}
                  width="24"
                  height={y1 - y0}
                  fill="transparent"
                  tabIndex={0}
                  role="img"
                  aria-label={`${bucket.label} 任务更新 ${bucket.total} 个，其中已完成 ${bucket.completed} 个`}
                  onMouseEnter={() => setActivePoint(index)}
                  onMouseLeave={() => setActivePoint(null)}
                  onPointerDown={() => setActivePoint(index)}
                  onFocus={() => setActivePoint(index)}
                  onBlur={() => setActivePoint(null)}
                />
                {index % (range === 7 ? 1 : 2) === 0 ||
                index === buckets.length - 1 ? (
                  <text
                    x={x(index)}
                    y={y1 + 20}
                    textAnchor={
                      index === 0
                        ? 'start'
                        : index === buckets.length - 1
                          ? 'end'
                          : 'middle'
                    }
                    className={styles.chartAxisLabel}
                  >
                    {bucket.label}
                  </text>
                ) : null}
              </g>
            ))}
          </svg>
          {activeBucket ? (
            <div className={styles.chartTip} role="status">
              {activeBucket.label} · 更新 {activeBucket.total} · 已完成{' '}
              {activeBucket.completed}
            </div>
          ) : null}
        </div>
      )}

      <div className={styles.chartFooter}>
        <div className={styles.chartLegend}>
          <span>
            <i className={styles.legendTotal} aria-hidden="true" />
            任务更新
          </span>
          <span>
            <i className={styles.legendCompleted} aria-hidden="true" />
            其中已完成
          </span>
        </div>
        {hasData ? (
          <details className={styles.dataDetails}>
            <summary>查看数据表</summary>
            <table>
              <caption>
                近 {range}{' '}
                天任务更新，单位：个；任务按最后更新时间归入本地日期。
              </caption>
              <thead>
                <tr>
                  <th scope="col">日期</th>
                  <th scope="col">任务更新</th>
                  <th scope="col">其中已完成</th>
                </tr>
              </thead>
              <tbody>
                {buckets.map((bucket) => (
                  <tr key={bucket.key}>
                    <th scope="row">{bucket.label}</th>
                    <td>{bucket.total}</td>
                    <td>{bucket.completed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        ) : null}
      </div>

      <p className={styles.trendNote}>
        基于最近 100
        条任务记录，按最后更新时间归入本地日期；仅统计任务，不代表平台审计事件总数。
      </p>
    </div>
  )
}
