import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { Search } from 'lucide-react'

import {
  Button,
  Checkbox,
  FormField,
  Icon,
  Input,
  Label,
  Link,
  PasswordInput,
} from '@/design-system'

describe('form controls', () => {
  it('renders button variants, loading and disabled states', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    const { rerender } = render(<Button onClick={onClick}>保存</Button>)

    await user.click(screen.getByRole('button', { name: '保存' }))
    expect(onClick).toHaveBeenCalledTimes(1)

    rerender(<Button loading>保存</Button>)
    const loadingButton = screen.getByRole('button', {
      name: '保存',
    }) as HTMLButtonElement
    expect(loadingButton.disabled).toBe(true)
    expect(loadingButton.getAttribute('aria-busy')).toBe('true')

    rerender(<Button disabled>保存</Button>)
    expect(
      (screen.getByRole('button', { name: '保存' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
  })

  it('wires labels, hints, errors and aria attributes through FormField', () => {
    const { rerender } = render(
      <FormField id="project-name" label="项目名称" hint="显示在项目列表">
        <Input />
      </FormField>,
    )

    const input = screen.getByLabelText('项目名称')
    expect(input.getAttribute('aria-describedby')).toBe('project-name-hint')
    expect(input.getAttribute('aria-invalid')).toBeNull()
    expect(screen.getByText('显示在项目列表')).not.toBeNull()

    rerender(
      <FormField id="project-name" label="项目名称" error="名称不能为空">
        <Input />
      </FormField>,
    )

    expect(screen.getByLabelText('项目名称').getAttribute('aria-invalid')).toBe(
      'true',
    )
    expect(
      screen.getByLabelText('项目名称').getAttribute('aria-describedby'),
    ).toBe('project-name-error')
    expect(screen.getByRole('alert').textContent).toBe('名称不能为空')
  })

  it('toggles password visibility with a labelled keyboard button', async () => {
    const user = userEvent.setup()
    render(
      <FormField id="password" label="密码">
        <PasswordInput />
      </FormField>,
    )

    const input = screen.getByLabelText('密码') as HTMLInputElement
    expect(input.type).toBe('password')

    await user.click(screen.getByRole('button', { name: '显示密码' }))
    expect(input.type).toBe('text')
    expect(
      screen
        .getByRole('button', { name: '隐藏密码' })
        .getAttribute('aria-pressed'),
    ).toBe('true')

    await user.click(screen.getByRole('button', { name: '隐藏密码' }))
    expect(input.type).toBe('password')
  })

  it('toggles a native checkbox through its label', async () => {
    const user = userEvent.setup()
    render(<Checkbox label="接收任务通知" description="只在流程变化时提醒。" />)

    const checkbox = screen.getByLabelText('接收任务通知') as HTMLInputElement
    expect(checkbox.checked).toBe(false)
    await user.click(checkbox)
    expect(checkbox.checked).toBe(true)
    expect(checkbox.getAttribute('aria-describedby')).not.toBeNull()
  })

  it('renders link variants and external attributes', () => {
    render(
      <>
        <Link href="/inbox">内部链接</Link>
        <Link href="https://example.com" external>
          外部链接
        </Link>
      </>,
    )

    const external = screen.getByRole('link', { name: '外部链接' })
    expect(external.getAttribute('target')).toBe('_blank')
    expect(external.getAttribute('rel')).toBe('noreferrer noopener')
  })

  it('renders a label with a required marker', () => {
    render(
      <Label htmlFor="required-field" required>
        必填字段
      </Label>,
    )
    expect(screen.getByText('必填字段')).not.toBeNull()
  })

  it('exposes an accessible label only when an icon is meaningful', () => {
    const { rerender } = render(<Icon icon={Search} label="搜索" />)
    expect(screen.getByRole('img', { name: '搜索' })).not.toBeNull()

    rerender(<Icon icon={Search} />)
    expect(screen.queryByRole('img')).toBeNull()
  })
})
