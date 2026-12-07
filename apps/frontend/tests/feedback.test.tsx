import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import {
  Alert,
  EmptyState,
  ErrorState,
  Skeleton,
  Spinner,
  StatusBadge,
  ToastProvider,
  useToast,
} from '@/design-system'

function ToastTrigger() {
  const { toast } = useToast()
  return (
    <button
      type="button"
      onClick={() =>
        toast({
          tone: 'success',
          title: '保存成功',
          description: '预览数据未写入。',
          duration: 0,
        })
      }
    >
      触发成功提示
    </button>
  )
}

describe('feedback components', () => {
  it('renders alerts with the appropriate live role', () => {
    const { rerender } = render(
      <Alert tone="info" title="信息" description="普通说明" />,
    )
    expect(screen.getByRole('status').textContent).toContain('信息')

    rerender(<Alert tone="danger" title="失败" description="操作未完成" />)
    expect(screen.getByRole('alert').textContent).toContain('失败')
  })

  it('renders status badges, spinner and skeleton semantics', () => {
    const { container } = render(
      <>
        <StatusBadge tone="success">已完成</StatusBadge>
        <Spinner label="加载数据" showLabel />
        <Skeleton lines={3} />
      </>,
    )

    expect(screen.getByText('已完成')).not.toBeNull()
    expect(screen.getByRole('status', { name: '加载数据' })).not.toBeNull()
    expect(
      container.querySelectorAll('[aria-hidden="true"]').length,
    ).toBeGreaterThanOrEqual(3)
  })

  it('renders empty and error states with actions', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()
    render(
      <>
        <EmptyState title="还没有项目" description="创建后显示在这里。" />
        <ErrorState title="加载失败" requestId="req-1" onRetry={onRetry} />
      </>,
    )

    expect(screen.getByText('还没有项目')).not.toBeNull()
    expect(screen.getByText('req-1')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: '重新加载' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('renders the compact empty state variant', () => {
    render(
      <EmptyState
        size="compact"
        title="暂无工作记录"
        description="完成或结束的任务会显示在这里。"
      />,
    )
    expect(screen.getByRole('status').getAttribute('data-size')).toBe('compact')
  })

  it('shows and dismisses a toast', () => {
    render(
      <ToastProvider>
        <ToastTrigger />
      </ToastProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: '触发成功提示' }))
    expect(screen.getByRole('status').textContent).toContain('保存成功')

    fireEvent.click(screen.getByRole('button', { name: '关闭通知' }))
    expect(screen.queryByText('保存成功')).toBeNull()
  })
})
