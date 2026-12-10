import { useEffect, useState } from 'react'

import { BrandMark, ErrorState, Skeleton } from '@/design-system'
import { isApiError, userMessage } from '@/shared/api/errors'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  CHOICE_LABELS,
  publicDefaults,
  systemVersion,
  type PublicDefaults,
  type SystemVersion,
} from './api'
import { PlatformWorkspace } from './platform-workspace'
import styles from './platform-workspace.module.css'

export function AboutPage() {
  useDocumentTitle('关于 · VERIX')
  const [version, setVersion] = useState<SystemVersion | null>(null)
  const [defaults, setDefaults] = useState<PublicDefaults | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<{
    message: string
    requestId?: string
  } | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([
      systemVersion(controller.signal),
      publicDefaults(controller.signal),
    ])
      .then(([ver, def]) => {
        setVersion(ver)
        setDefaults(def)
        setError(null)
        setLoading(false)
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return
        setError({
          message: userMessage(caught, '无法加载版本信息。'),
          requestId: isApiError(caught) ? caught.requestId : undefined,
        })
        setLoading(false)
      })
    return () => controller.abort()
  }, [tick])

  return (
    <PlatformWorkspace>
      {error ? (
        <div className={`${styles.card} ${styles.pad}`}>
          <ErrorState
            title={error.message}
            requestId={error.requestId}
            onRetry={() => {
              setLoading(true)
              setTick((current) => current + 1)
            }}
          />
        </div>
      ) : loading ? (
        <div className={`${styles.card} ${styles.pad}`}>
          <Skeleton lines={4} />
        </div>
      ) : (
        <section className={styles.aboutGrid}>
          <div
            className={`${styles.card} ${styles.cardInk} ${styles.inkSpecCard}`}
          >
            <div className={styles.metricTop}>
              <BrandMark inverted label={defaults?.platform_name || 'VERIX'} />
              <span className={styles.inkBadgeOk}>Atelier</span>
            </div>

            <div className={styles.kvGrid}>
              <div className={styles.inkKvBox}>
                <div className={styles.inkKvKey}>平台版本</div>
                <div className={styles.inkKvVal}>
                  {version?.platform_version ?? '—'}
                </div>
              </div>
              <div className={styles.inkKvBox}>
                <div className={styles.inkKvKey}>API 契约</div>
                <div className={styles.inkKvVal}>
                  {version?.api_version ?? '—'}
                </div>
              </div>
            </div>

            <div className={styles.pigmentStrip} aria-hidden="true">
              <span className={styles.dotVermilion} />
              <span className={styles.dotCobalt} />
              <span className={styles.dotViridian} />
              <span className={styles.dotMarigold} />
              <span className={styles.dotBerry} />
            </div>
          </div>

          <div className={`${styles.card} ${styles.sectionCard}`}>
            <h2 className={styles.sectionTitle}>当前平台默认参数</h2>
            <div className={styles.kvGrid}>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>平台名称</div>
                <div className={styles.kvVal}>
                  {defaults?.platform_name ?? 'VERIX'}
                </div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>默认主题</div>
                <div className={styles.kvVal}>
                  {defaults
                    ? (CHOICE_LABELS[defaults.default_theme] ??
                      defaults.default_theme)
                    : '—'}
                </div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>默认语言</div>
                <div className={styles.kvVal}>
                  {defaults
                    ? (CHOICE_LABELS[defaults.default_locale] ??
                      defaults.default_locale)
                    : '—'}
                </div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>默认密度</div>
                <div className={styles.kvVal}>
                  {defaults
                    ? (CHOICE_LABELS[defaults.default_density] ??
                      defaults.default_density)
                    : '—'}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </PlatformWorkspace>
  )
}
