import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Tooltip } from '@/design-system'

describe('Tooltip', () => {
  it('renders an associated tooltip label', () => {
    render(
      <Tooltip label="展开侧边栏">
        <button type="button">菜单</button>
      </Tooltip>,
    )
    expect(screen.getByRole('tooltip').textContent).toBe('展开侧边栏')
    expect(screen.getByRole('button', { name: '菜单' })).not.toBeNull()
  })
})
