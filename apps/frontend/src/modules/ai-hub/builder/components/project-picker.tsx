import type { AiProject } from '../../api'
import styles from '../builder-shared.module.css'

export function ProjectPicker({
  projects,
  value,
  onChange,
  disabled = false,
  note = '切换项目会清空当前输入与未保存草稿',
}: {
  projects: AiProject[]
  value: string
  onChange: (projectId: string) => void
  disabled?: boolean
  note?: string
}) {
  return (
    <label className={styles.projectPicker}>
      <span className={styles.projectPickerLabel}>当前项目</span>
      <select
        aria-label="当前项目"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || projects.length === 0}
      >
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
      <span className={styles.projectPickerNote}>{note}</span>
    </label>
  )
}
