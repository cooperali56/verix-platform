import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'

import { signOut } from './session'

export function SignOutButton() {
  const { t } = useTranslation('auth')
  const [pending, setPending] = useState(false)

  async function exit() {
    setPending(true)
    try {
      await signOut()
    } catch {
      toast.error(t('signOutFailed'))
      setPending(false)
    }
  }

  return (
    <Button
      variant="outline"
      className="toolbar-icon"
      aria-label={t('signOut')}
      title={t('signOut')}
      disabled={pending}
      onClick={() => void exit()}
    >
      <LogOut data-icon="inline-start" aria-hidden="true" />
    </Button>
  )
}
