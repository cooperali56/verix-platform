import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { CommandPalette, type CommandPaletteItem } from '@/design-system'

const items: CommandPaletteItem[] = [
  {
    id: 'users',
    label: '用户管理',
    description: '账号与角色',
    to: '/app/settings/users',
  },
  {
    id: 'account',
    label: '个人设置',
    description: '资料与偏好',
    to: '/app/account',
  },
]

function Harness({
  onSelect = vi.fn(),
  onClose = vi.fn(),
}: {
  onSelect?: (item: CommandPaletteItem) => void
  onClose?: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        打开快速访问
      </button>
      <CommandPalette
        open={open}
        items={items}
        onSelect={(item) => {
          onSelect(item)
        }}
        onClose={() => {
          onClose()
          setOpen(false)
        }}
      />
    </>
  )
}

describe('CommandPalette', () => {
  it('filters items and opens the keyboard-selected entry', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<Harness onSelect={onSelect} />)

    await user.click(screen.getByRole('button', { name: '打开快速访问' }))
    const input = await screen.findByRole('combobox', {
      name: '搜索可访问的功能',
    })
    expect(document.activeElement).toBe(input)

    await user.type(input, '用户')
    expect(screen.queryByRole('option', { name: /个人设置/ })).toBeNull()
    await user.keyboard('{Enter}')

    expect(onSelect).toHaveBeenCalledWith(items[0])
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('supports arrow navigation and Escape focus restoration', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const trigger = screen.getByRole('button', { name: '打开快速访问' })
    await user.click(trigger)
    const input = await screen.findByRole('combobox', {
      name: '搜索可访问的功能',
    })

    await user.type(input, '设置')
    await user.keyboard('{ArrowDown}')
    expect(
      screen
        .getByRole('option', { name: /个人设置/ })
        .getAttribute('aria-selected'),
    ).toBe('true')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })

  it('shows an honest empty result', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: '打开快速访问' }))
    await user.type(
      await screen.findByRole('combobox', { name: '搜索可访问的功能' }),
      '不存在的入口',
    )
    expect(screen.getByRole('status').textContent).toContain('没有匹配的入口')
  })
})
