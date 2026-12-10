import { Link, StatusPage } from '@/design-system'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

export function NotFoundPage() {
  useDocumentTitle('页面不存在 · VERIX')
  return (
    <StatusPage
      code={404}
      description="请求的页面不存在或尚未启用。"
      action={<Link href="/app">返回首页</Link>}
    />
  )
}
