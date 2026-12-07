import { Outlet } from 'react-router-dom'

import { ModuleTabs } from './module-tabs'
import styles from './module-layout.module.css'

export type ModuleLayoutProps = {
  moduleId: string
}

export function ModuleLayout({ moduleId }: ModuleLayoutProps) {
  return (
    <div className={styles.layout}>
      <ModuleTabs moduleId={moduleId} />
      <Outlet />
    </div>
  )
}
