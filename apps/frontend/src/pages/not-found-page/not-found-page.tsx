import { Link, StatusPage } from '@/design-system'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import styles from './not-found-page.module.css'

export function NotFoundPage() {
  useDocumentTitle('页面不存在 · VERIX')
  return (
    <main className={styles.page}>
      <StatusPage
        code={404}
        description="该地址没有对应的页面。请返回工作空间继续操作。"
        action={<Link href="/app">返回工作空间</Link>}
      />
    </main>
  )
}
