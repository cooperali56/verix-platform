import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import {
  Button,
  Metric,
  PageHeader,
  PageSection,
  Surface,
  Timeline,
  TimelineItem,
  WorkspaceHero,
} from '@/design-system'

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

  it('renders surface, metric and workspace hero primitives', () => {
    const { container } = render(
      <>
        <Surface variant="subtle" data-testid="surface">
          <WorkspaceHero
            eyebrow="VERIX · 工作空间"
            title="你好，operator"
            description="继续你的质量工程工作。"
            actions={<Button size="sm">刷新</Button>}
          />
          <Metric label="可见项目" value={3} hint="质量工程平台" />
        </Surface>
      </>,
    )
    expect(
      screen.getByRole('heading', { name: '你好，operator' }),
    ).not.toBeNull()
    expect(screen.getByText('VERIX · 工作空间')).not.toBeNull()
    expect(screen.getByText('质量工程平台')).not.toBeNull()
    expect(screen.getByRole('button', { name: '刷新' })).not.toBeNull()
    expect(container.querySelector('[data-variant="subtle"]')).not.toBeNull()
  })

  it('renders all five surface variants', () => {
    const { container } = render(
      <>
        <Surface variant="standard">standard</Surface>
        <Surface variant="feature">feature</Surface>
        <Surface variant="subtle">subtle</Surface>
        <Surface variant="open">open</Surface>
        <Surface variant="elevated">elevated</Surface>
      </>,
    )
    for (const variant of [
      'standard',
      'feature',
      'subtle',
      'open',
      'elevated',
    ]) {
      expect(
        container.querySelector(`[data-variant="${variant}"]`),
      ).not.toBeNull()
    }
  })

  it('renders a lightweight status timeline', () => {
    render(
      <Timeline>
        <TimelineItem
          title="健康检查"
          meta="已完成 · 12/07 16:05"
          tone="success"
        />
        <TimelineItem title="审计保留清理" meta="运行中" tone="running" />
      </Timeline>,
    )
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('健康检查')).not.toBeNull()
    expect(screen.getByText('运行中')).not.toBeNull()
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
