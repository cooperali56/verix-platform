import { Copy } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from './button'

export function BusinessNumber({ value }: { value: string }) {
  const { t } = useTranslation('common')
  const label = t('copyBusinessNumber', { value })
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="whitespace-nowrap font-mono"
      aria-label={label}
      title={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          toast.success(t('businessNumberCopied'))
        } catch {
          toast.error(t('businessNumberCopyFailed'))
        }
      }}
    >
      {value}
      <Copy aria-hidden="true" />
    </Button>
  )
}

export function TechnicalID({ value }: { value: string }) {
  const { t } = useTranslation('common')
  return (
    <details className="min-w-0 text-sm">
      <summary className="cursor-pointer text-muted-foreground">
        {t('technicalId')}
      </summary>
      <code className="block wrap-break-word py-1">{value}</code>
    </details>
  )
}
