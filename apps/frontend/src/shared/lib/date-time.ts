const shortDateTime = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatShortDateTime(date: Date): string {
  return shortDateTime.format(date)
}

export function formatShortTimestamp(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : formatShortDateTime(date)
}
