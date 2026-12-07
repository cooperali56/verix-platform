import type { ReactNode } from 'react'

import { ThemeToggle } from '@/design-system'

import styles from './auth-layout.module.css'

export type AuthLayoutProps = {
  children: ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className={styles.layout}>
      <aside className={styles.brandPanel} aria-label="VERIX 品牌介绍">
        <div className={styles.brandTop}>
          <span className={styles.brandMark} aria-hidden="true">
            V
          </span>
          <span className={styles.wordmark}>VERIX</span>
        </div>

        <div className={styles.brandCenter}>
          <p className={styles.workspace}>软件质量工程工作空间</p>
          <p className={styles.brandTitle}>
            <span className={styles.brandTitlePrimary}>让质量工程</span>
            <span className={styles.brandTitleAccent}>更精准，更高效。</span>
          </p>
          <p className={styles.brandText}>
            统一业务上下文、测试活动与质量资产。
          </p>
        </div>

        <p className={styles.brandFoot}>精密工程 · 智能协作</p>
      </aside>

      <main className={styles.formPanel}>
        <div className={styles.formArea}>{children}</div>
        <div className={styles.themeSlot}>
          <ThemeToggle />
        </div>
      </main>
    </div>
  )
}
