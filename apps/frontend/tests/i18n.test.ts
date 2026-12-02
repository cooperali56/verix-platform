import { describe, expect, it } from 'vitest'

import { createI18n, defaultLocale, isLocale } from '@/i18n'

describe('Workbench translations', () => {
  it('defaults to simplified Chinese and accepts supported locales', () => {
    expect(defaultLocale).toBe('zh-CN')
    expect(isLocale('zh-CN')).toBe(true)
    expect(isLocale('en-US')).toBe(true)
    expect(isLocale('en')).toBe(false)
  })

  it('provides the same translation keys in every namespace', () => {
    const instance = createI18n(defaultLocale)
    for (const namespace of instance.options.ns ?? []) {
      expect(
        Object.keys(instance.getResourceBundle('en-US', namespace)).sort(),
      ).toEqual(
        Object.keys(instance.getResourceBundle('zh-CN', namespace)).sort(),
      )
    }
  })

  it('localizes interpolation, plural forms, dates and numbers', () => {
    const zh = createI18n('zh-CN')
    const en = createI18n('en-US')
    expect(zh.t('accounts:count', { from: 1, to: 5, total: 9 })).toBe(
      '第 1–5 条，共 9 条',
    )
    expect(en.t('gallery:itemCount', { count: 1 })).toBe('1 item')
    expect(en.t('gallery:itemCount', { count: 1200 })).toBe('1,200 items')
    expect(zh.t('gallery:itemCount', { count: 1200 })).toBe('1,200 项')

    const value = new Date('2026-01-15T12:00:00Z')
    const options = { dateStyle: 'long', timeZone: 'UTC' } as const
    for (const [locale, instance] of [
      ['zh-CN', zh],
      ['en-US', en],
    ] as const) {
      expect(
        instance.t('gallery:dateValue', {
          value,
          formatParams: { value: options },
        }),
      ).toBe(new Intl.DateTimeFormat(locale, options).format(value))
    }
    expect(en.t('gallery:numberValue', { value: 1234.5 })).toBe('1,234.5')
  })
})
