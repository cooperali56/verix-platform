import type { ReactNode } from 'react'

export type WorkspaceLogEntry = {
  id: string
  time: string
  level: string
  text: string
}

export function WorkspaceLog({
  entries,
  label,
  empty,
}: {
  entries: WorkspaceLogEntry[]
  label: string
  empty: string
}) {
  return (
    <ol aria-label={label} className="divide-y font-mono text-xs">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 py-2 sm:grid-cols-[auto_auto_minmax(0,1fr)]"
        >
          <span className="text-muted-foreground">{entry.time}</span>
          <strong className="font-medium">{entry.level}</strong>
          <span className="col-span-full break-words sm:col-span-1">
            {entry.text}
          </span>
        </li>
      ))}
      {!entries.length && (
        <li className="py-2 text-muted-foreground">{empty}</li>
      )}
    </ol>
  )
}

export function WorkspaceInspector({
  entries,
}: {
  entries: { id: string; term: string; value: ReactNode }[]
}) {
  return (
    <dl className="grid gap-3 text-sm">
      {entries.map(({ id, term, value }) => (
        <div
          className="grid min-w-0 gap-1 border-b pb-2 last:border-0 last:pb-0"
          key={id}
        >
          <dt className="text-xs text-muted-foreground">{term}</dt>
          <dd className="m-0 break-words font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
