import { describe, expect, it, beforeEach } from 'vitest'

import {
  pruneRecentVisits,
  readRecentVisits,
  recordRecentVisit,
} from '@/layouts/app-shell/recent-visits'

const userA = 'user-a'
const userB = 'user-b'
const allowed = new Set(['/app/settings/users', '/app/account'])

describe('recent visits', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('keeps separate history per account', () => {
    recordRecentVisit(userA, {
      id: 'users',
      label: '用户管理',
      to: '/app/settings/users',
    })
    recordRecentVisit(userB, {
      id: 'account',
      label: '个人设置',
      to: '/app/account',
    })

    expect(readRecentVisits(userA).map((item) => item.to)).toEqual([
      '/app/settings/users',
    ])
    expect(readRecentVisits(userB).map((item) => item.to)).toEqual([
      '/app/account',
    ])
  })

  it('ignores external paths and prunes routes outside the current permission', () => {
    window.localStorage.setItem(
      `verix-recent-visits:${userA}`,
      JSON.stringify([
        { id: 'evil', label: '外部', to: 'https://evil.example', visitedAt: 1 },
        {
          id: 'audit',
          label: '审计日志',
          to: '/app/platform/audit',
          visitedAt: 2,
        },
        {
          id: 'account',
          label: '个人设置',
          to: '/app/account',
          visitedAt: 3,
        },
      ]),
    )

    expect(readRecentVisits(userA).map((item) => item.to)).toEqual([
      '/app/platform/audit',
      '/app/account',
    ])
    expect(pruneRecentVisits(userA, allowed).map((item) => item.to)).toEqual([
      '/app/account',
    ])
    expect(readRecentVisits(userA).map((item) => item.to)).toEqual([
      '/app/account',
    ])
  })

  it('does nothing without a user scope', () => {
    recordRecentVisit(null, {
      id: 'account',
      label: '个人设置',
      to: '/app/account',
    })
    expect(readRecentVisits(null)).toEqual([])
  })
})
