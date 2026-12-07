import type { ReactNode } from 'react'
import './orbit-home.css'

export function OrbitHomeLayout({
  heading,
  hero,
  recent,
  metrics,
  workspace,
  status,
}: {
  heading: ReactNode
  hero: ReactNode
  recent: ReactNode
  metrics: ReactNode
  workspace: ReactNode
  status: ReactNode
}) {
  return (
    <div className="page page-layout-fluid orbit-home">
      {heading}
      <div className="orbit-home-split">
        {hero}
        {recent}
      </div>
      {metrics}
      <div className="orbit-home-split">
        {workspace}
        {status}
      </div>
    </div>
  )
}
