import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { BrandMark } from '@/design-system'

describe('BrandMark', () => {
  it('is decorative when the VERIX wordmark sits next to it', () => {
    render(<BrandMark />)
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('exposes an accessible name when it stands alone', () => {
    render(<BrandMark size="lg" label="VERIX" />)
    expect(screen.getByRole('img', { name: 'VERIX' })).not.toBeNull()
  })
})
