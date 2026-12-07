import styles from './role-badge-list.module.css'

export type RoleBadge = {
  id: string
  name: string
}

export type RoleBadgeListProps = {
  roles: RoleBadge[]
  max?: number
}

export function RoleBadgeList({ roles, max = 2 }: RoleBadgeListProps) {
  if (roles.length === 0) {
    return <span className={styles.empty}>未分配</span>
  }

  const shown = roles.slice(0, max)
  const hidden = roles.slice(max)

  return (
    <span className={styles.list} role="list" aria-label="角色">
      {shown.map((role) => (
        <span className={styles.badge} role="listitem" key={role.id}>
          {role.name}
        </span>
      ))}
      {hidden.length > 0 ? (
        <span
          className={styles.more}
          role="listitem"
          tabIndex={0}
          title={hidden.map((role) => role.name).join('、')}
          aria-label={`还有 ${hidden.length} 个角色：${hidden
            .map((role) => role.name)
            .join('、')}`}
        >
          +{hidden.length}
        </span>
      ) : null}
    </span>
  )
}
