import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'

export function AccessDenied() {
  const { t } = useTranslation(['roles', 'common'])
  return (
    <div className="page page-layout-reading">
      <h1 className="page-title">{t('denied')}</h1>
      <EmptyState description={t('deniedDescription')}>
        <Button asChild variant="outline">
          <Link to="/">{t('common:returnOverview')}</Link>
        </Button>
      </EmptyState>
    </div>
  )
}
