import { Outlet } from 'react-router-dom'

import { PageHeader } from '@/design-system'

import { navigationRegistry } from './navigation'
import { ModuleTabs } from './module-tabs'
import styles from './module-layout.module.css'

export type ModuleLayoutProps = {
  moduleId: string
}

export function ModuleLayout({ moduleId }: ModuleLayoutProps) {
  const module = navigationRegistry.modules.find((item) => item.id === moduleId)

  return (
    <div className={styles.layout}>
      {module ? (
        <PageHeader title={module.label} description={module.description} />
      ) : null}
      <ModuleTabs moduleId={moduleId} />
      <Outlet />
    </div>
  )
}
