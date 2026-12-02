type Snapshot = Record<string, unknown>

export function DiffEditor({
  before,
  after,
  beforeLabel,
  afterLabel,
  label,
  empty,
}: {
  before: Snapshot
  after: Snapshot
  beforeLabel: string
  afterLabel: string
  label: string
  empty: string
}) {
  const keys = [
    ...new Set([...Object.keys(before), ...Object.keys(after)]),
  ].sort()
  if (!keys.length)
    return <p className="text-sm text-muted-foreground">{empty}</p>
  return (
    <div className="grid gap-3 sm:grid-cols-2" aria-label={label} role="group">
      {[
        { values: before, heading: beforeLabel },
        { values: after, heading: afterLabel },
      ].map(({ values, heading }) => (
        <section
          className="min-w-0 overflow-hidden rounded-lg border bg-card"
          key={heading}
          aria-label={heading}
        >
          <h3 className="border-b bg-muted px-3 py-2 text-sm font-semibold">
            {heading}
          </h3>
          <dl className="divide-y font-mono text-xs">
            {keys.map((key) => (
              <div className="grid gap-1 px-3 py-2" key={key}>
                <dt className="font-semibold">{key}</dt>
                <dd className="break-all text-muted-foreground">
                  {Object.hasOwn(values, key)
                    ? JSON.stringify(values[key])
                    : '—'}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}
