import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Placeholder } from '@/app/placeholder'

describe('Phase 00 placeholder', () => {
  it('renders the minimal entry without any Frontend 1.0 surface', () => {
    render(<Placeholder />)
    expect(screen.getByRole('heading', { name: 'VERIX' })).not.toBeNull()
    expect(screen.getByText('前端 2.0 基座将在 Phase 01 建立。')).not.toBeNull()
  })
})
