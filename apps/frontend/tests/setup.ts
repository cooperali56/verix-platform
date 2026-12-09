import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

import { clearSharedProfile } from '@/modules/account/api'

afterEach(() => {
  cleanup()
  clearSharedProfile()
  window.localStorage.clear()
  window.sessionStorage.clear()
  document.documentElement.dataset.theme = 'dark'
  delete document.documentElement.dataset.density
  document.documentElement.style.colorScheme = ''
})
