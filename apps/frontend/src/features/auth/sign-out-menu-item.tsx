import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { DropdownMenuItem } from '@/components/ui/dropdown-menu'

import { signOut } from './session'

export function SignOutMenuItem() {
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
    <DropdownMenuItem
      disabled={pending}
      onSelect={(event) => {
        event.preventDefault()
        void exit()
      }}
    >
      <LogOut aria-hidden="true" />
      {t('signOut')}
    </DropdownMenuItem>
  )
}
