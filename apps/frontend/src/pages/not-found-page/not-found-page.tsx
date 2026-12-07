import { SearchX } from 'lucide-react'

import { EmptyState, Link } from '@/design-system'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import styles from './not-found-page.module.css'

export function NotFoundPage() {
  useDocumentTitle('页面不存在 · VERIX')
  return (
    <main className={styles.page}>
      <EmptyState
        icon={SearchX}
        title="页面不存在"
        description="该地址没有对应的页面。Frontend 2.0 只提供当前阶段的基座与开发预览。"
        action={<Link href="/">返回基座</Link>}
      />
    </main>
  )
}
