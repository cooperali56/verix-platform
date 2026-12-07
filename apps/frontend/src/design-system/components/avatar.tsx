import styles from './avatar.module.css'

export type AvatarSize = 'sm' | 'md'

export type AvatarProps = {
  name: string
  size?: AvatarSize
}

export function Avatar({ name, size = 'md' }: AvatarProps) {
  const initial = name.trim().slice(0, 1).toUpperCase() || '?'
  return (
    <span
      className={styles.avatar}
      data-size={size}
      aria-hidden="true"
      title={name}
    >
      {initial}
    </span>
  )
}
