import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { StatusPage } from '@/design-system'

describe('StatusPage', () => {
  it('renders a semantic status page', () => {
    render(
      <StatusPage
        code={500}
        description="服务暂时不可用。"
        action={<button type="button">重新加载</button>}
      />,
    )
    expect(screen.getByRole('alert')).not.toBeNull()
    expect(
      screen.getByRole('heading', { name: '服务暂时不可用' }),
    ).not.toBeNull()
    expect(screen.getByRole('button', { name: '重新加载' })).not.toBeNull()
  })
})
