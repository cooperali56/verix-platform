import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useOnlineStatus } from '@/shared/lib/use-online-status'

function Probe() {
  return (
    <output aria-label="在线状态">
      {useOnlineStatus() ? 'online' : 'offline'}
    </output>
  )
}

describe('online status', () => {
  it('reacts to browser online/offline events', () => {
    render(<Probe />)
    expect(screen.getByLabelText('在线状态').textContent).toBe('online')
    act(() => window.dispatchEvent(new Event('offline')))
    expect(screen.getByLabelText('在线状态').textContent).toBe('offline')
    act(() => window.dispatchEvent(new Event('online')))
    expect(screen.getByLabelText('在线状态').textContent).toBe('online')
  })
})
