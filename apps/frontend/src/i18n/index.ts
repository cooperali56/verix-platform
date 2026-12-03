import { createInstance } from 'i18next'
import { initReactI18next, useTranslation } from 'react-i18next'

import accountsEn from './accounts/en-US.json'
import accountsZh from './accounts/zh-CN.json'
import assetComponentsEn from './asset-components/en-US.json'
import assetComponentsZh from './asset-components/zh-CN.json'
import assetPlaygroundEn from './asset-playground/en-US.json'
import assetPlaygroundZh from './asset-playground/zh-CN.json'
import assetWorkspacesEn from './asset-workspaces/en-US.json'
import assetWorkspacesZh from './asset-workspaces/zh-CN.json'
import auditEn from './audit/en-US.json'
import auditZh from './audit/zh-CN.json'
import authEn from './auth/en-US.json'
import authZh from './auth/zh-CN.json'
import commonEn from './common/en-US.json'
import commonZh from './common/zh-CN.json'
import configurationEn from './configuration/en-US.json'
import configurationZh from './configuration/zh-CN.json'
import frontendAssetsEn from './frontend-assets/en-US.json'
import frontendAssetsZh from './frontend-assets/zh-CN.json'
import galleryEn from './gallery/en-US.json'
import galleryZh from './gallery/zh-CN.json'
import projectsEn from './projects/en-US.json'
import projectsZh from './projects/zh-CN.json'
import rolesEn from './roles/en-US.json'
import rolesZh from './roles/zh-CN.json'
import settingsEn from './settings/en-US.json'
import settingsZh from './settings/zh-CN.json'
import systemEn from './system/en-US.json'
import systemZh from './system/zh-CN.json'
import tasksEn from './tasks/en-US.json'
import tasksZh from './tasks/zh-CN.json'
import workbenchEn from './workbench/en-US.json'
import workbenchZh from './workbench/zh-CN.json'

export const locales = ['zh-CN', 'en-US'] as const
export type Locale = (typeof locales)[number]
export const defaultLocale = 'zh-CN'
const storageKey = 'verix-language'
const resources = {
  'zh-CN': {
    accounts: accountsZh,
    assetComponents: assetComponentsZh,
    assetWorkspaces: assetWorkspacesZh,
    assetPlayground: assetPlaygroundZh,
    audit: auditZh,
    configuration: configurationZh,
    auth: authZh,
    projects: projectsZh,
    roles: rolesZh,
    common: commonZh,
    gallery: galleryZh,
    frontendAssets: frontendAssetsZh,
    settings: settingsZh,
    system: systemZh,
    tasks: tasksZh,
    workbench: workbenchZh,
  },
  'en-US': {
    accounts: accountsEn,
    assetComponents: assetComponentsEn,
    assetWorkspaces: assetWorkspacesEn,
    assetPlayground: assetPlaygroundEn,
    audit: auditEn,
    configuration: configurationEn,
    auth: authEn,
    projects: projectsEn,
    roles: rolesEn,
    common: commonEn,
    gallery: galleryEn,
    frontendAssets: frontendAssetsEn,
    settings: settingsEn,
    system: systemEn,
    tasks: tasksEn,
    workbench: workbenchEn,
  },
}

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common'
    resources: (typeof resources)['zh-CN']
  }
}

export function isLocale(value: unknown): value is Locale {
  return locales.some((locale) => locale === value)
}

function readSavedLocale(): Locale | undefined {
  try {
    const saved = localStorage.getItem(storageKey)
    if (isLocale(saved)) return saved
  } catch {
    // The app can still switch languages when browser storage is unavailable.
  }
  return undefined
}

export function createI18n(locale: Locale, app = false) {
  const instance = createInstance()
  if (app) instance.use(initReactI18next)
  void instance.init({
    resources,
    lng: locale,
    fallbackLng: defaultLocale,
    supportedLngs: locales,
    load: 'currentOnly',
    defaultNS: 'common',
    ns: Object.keys(resources[defaultLocale]),
    initAsync: false,
    interpolation: { escapeValue: false },
  })
  return instance
}

export const i18n = createI18n(readSavedLocale() ?? defaultLocale, true)

let personalLocale = false

export function applyDefaultLocale(locale: Locale) {
  if (personalLocale || readSavedLocale()) return
  void i18n.changeLanguage(locale)
}

export function useLanguage() {
  const { i18n: instance } = useTranslation()
  const locale = isLocale(instance.resolvedLanguage)
    ? instance.resolvedLanguage
    : defaultLocale
  async function setLocale(nextLocale: Locale) {
    personalLocale = true
    await instance.changeLanguage(nextLocale)
    try {
      localStorage.setItem(storageKey, nextLocale)
    } catch {
      // Keep the language usable for this session even without storage.
    }
  }
  return { locale, setLocale }
}
