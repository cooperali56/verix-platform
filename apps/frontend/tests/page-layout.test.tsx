import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { Button, PageHeader, PageSection } from '@/design-system'

describe('page layout components', () => {
  it('renders a page header with description and actions', () => {
    render(
      <PageHeader
        eyebrow="工作台"
        title="质量工程工作台"
        description="真实描述"
        actions={<Button size="sm">操作</Button>}
      />,
    )
    expect(
      screen.getByRole('heading', { name: '质量工程工作台' }),
    ).not.toBeNull()
    expect(screen.getByText('工作台')).not.toBeNull()
    expect(screen.getByText('真实描述')).not.toBeNull()
    expect(screen.getByRole('button', { name: '操作' })).not.toBeNull()
  })

  it('associates a page section with its heading and action', () => {
    render(
      <PageSection
        title="我的待办"
        description="说明"
        action={<Button>刷新</Button>}
      >
        <p>内容</p>
      </PageSection>,
    )
    expect(screen.getByRole('heading', { name: '我的待办' })).not.toBeNull()
    expect(screen.getByText('说明')).not.toBeNull()
    expect(screen.getByRole('button', { name: '刷新' })).not.toBeNull()
  })

  it('renders links inside a router context', () => {
    function Wrapper({ children }: { children: ReactNode }) {
      return <MemoryRouter>{children}</MemoryRouter>
    }
    render(
      <Wrapper>
        <Routes>
          <Route path="*" element={<span>路由</span>} />
        </Routes>
      </Wrapper>,
    )
    expect(screen.getByText('路由')).not.toBeNull()
  })
})
