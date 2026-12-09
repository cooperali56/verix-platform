import { fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { describe, expect, it } from 'vitest'

import { useFocusTrap, useMenuKeyboard } from '@/design-system'

function Trap() {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref, true)
  return (
    <div ref={ref}>
      <button type="button">第一个</button>
      <button type="button">第二个</button>
    </div>
  )
}

function Menu() {
  const ref = useRef<HTMLDivElement>(null)
  useMenuKeyboard(ref, true)
  return (
    <div ref={ref} role="menu">
      <button type="button" role="menuitem">
        菜单一
      </button>
      <button type="button" role="menuitem">
        菜单二
      </button>
    </div>
  )
}

describe('focus and menu keyboard', () => {
  it('wraps Tab focus inside a trap', () => {
    render(<Trap />)
    const first = screen.getByRole('button', { name: '第一个' })
    const second = screen.getByRole('button', { name: '第二个' })
    second.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(first)
    first.focus()
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(second)
  })

  it('moves between menu items with arrow keys and Home/End', () => {
    render(<Menu />)
    const first = screen.getByRole('menuitem', { name: '菜单一' })
    const second = screen.getByRole('menuitem', { name: '菜单二' })
    first.focus()
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(second)
    fireEvent.keyDown(document, { key: 'Home' })
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(document, { key: 'End' })
    expect(document.activeElement).toBe(second)
    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(first)
  })
})
