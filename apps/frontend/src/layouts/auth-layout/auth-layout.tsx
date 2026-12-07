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
        <BrandStructure />
        <div className={styles.brandTop}>
          <span className={styles.brandMark} aria-hidden="true">
            V
          </span>
          <span className={styles.wordmark}>VERIX</span>
        </div>
        <div className={styles.brandCopy}>
          <p className={styles.workspace}>
            <span className={styles.workspaceDot} aria-hidden="true" />
            软件质量工程工作空间
          </p>
          <p className={styles.brandTitle}>让质量工程更精准，更高效。</p>
          <p className={styles.brandText}>
            统一业务上下文、测试活动与质量资产。
          </p>
        </div>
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

function BrandStructure() {
  return (
    <svg
      className={styles.structure}
      viewBox="0 0 800 800"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <circle cx="400" cy="400" r="280" />
        <circle cx="400" cy="400" r="382" />
        <path d="M-80 620 L400 60 L880 620" />
        <path d="M-80 720 L400 160 L880 720" />
        <path d="M80 400 H720" />
        <path d="M400 40 V760" />
      </g>
    </svg>
  )
}
