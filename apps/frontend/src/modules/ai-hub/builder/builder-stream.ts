import { authSession } from '@/modules/auth'
import { ApiError, apiClient, fromResponse } from '@/shared/api'

export type RunStreamEvent = {
  runId: string
  seq: number
  type: string
  data: Record<string, unknown>
}

export type StreamClose = {
  runId: string
  status: string
}

export type ConsumeOptions = {
  projectId: string
  runId: string
  after: number
  /** Builder and debug runs use different SSE paths. */
  path?: 'builder' | 'run'
  signal: AbortSignal
  onEvent: (event: RunStreamEvent) => void
  onClose: (close: StreamClose) => void
  onComment?: () => void
}

function parseEventBlock(block: string): {
  event: string
  id: string | null
  data: string | null
} | null {
  const lines = block.split(/\r?\n/)
  let event = 'message'
  let id: string | null = null
  const dataLines: string[] = []
  for (const line of lines) {
    if (!line || line.startsWith(':')) continue
    const separator = line.indexOf(':')
    const field = separator === -1 ? line : line.slice(0, separator)
    let value = separator === -1 ? '' : line.slice(separator + 1)
    if (value.startsWith(' ')) value = value.slice(1)
    if (field === 'event') event = value
    else if (field === 'id') id = value
    else if (field === 'data') dataLines.push(value)
  }
  if (dataLines.length === 0) return null
  return { event, id, data: dataLines.join('\n') }
}

/**
 * Consume a VERIX SSE run stream with fetch so the Authorization header is
 * preserved. Resolves after `stream.closed`; resolves `false` when the body
 * ends without the sentinel so the caller can resume with `after`.
 */
export async function consumeRunStream({
  projectId,
  runId,
  after,
  path = 'builder',
  signal,
  onEvent,
  onClose,
  onComment,
}: ConsumeOptions): Promise<boolean> {
  const segment = path === 'builder' ? 'builder/runs' : 'runs'
  const response = await fetch(
    `${apiClient.baseUrl}/ai/${segment}/${runId}/events?project_id=${encodeURIComponent(projectId)}&after=${after}`,
    {
      headers: {
        Accept: 'text/event-stream',
        Authorization: `Bearer ${authSession.getAccessToken() ?? ''}`,
      },
      signal,
      credentials: 'same-origin',
    },
  )

  if (!response.ok) {
    let body: unknown
    try {
      body = await response.json()
    } catch {
      body = undefined
    }
    throw fromResponse(response.status, body)
  }
  if (!response.body) {
    throw new ApiError('服务未返回事件流。', { code: 'invalid_response' })
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let closed = false

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      buffer = buffer.replace(/\r\n/g, '\n')
      let boundary = buffer.indexOf('\n\n')
      while (boundary !== -1) {
        const block = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)
        if (block.trim().length === 0) {
          onComment?.()
        } else if (block.trim().startsWith(':')) {
          onComment?.()
        } else {
          const parsed = parseEventBlock(block)
          if (parsed?.data) {
            let payload: unknown
            try {
              payload = JSON.parse(parsed.data)
            } catch {
              payload = undefined
            }
            if (parsed.event === 'stream.closed') {
              closed = true
              const data =
                payload && typeof payload === 'object'
                  ? (payload as Record<string, unknown>)
                  : {}
              onClose({
                runId,
                status: String(data.status ?? 'unknown'),
              })
              return true
            }
            if (payload && typeof payload === 'object') {
              const data = payload as Record<string, unknown>
              onEvent({
                runId: String(data.run_id ?? runId),
                seq:
                  typeof data.seq === 'number'
                    ? data.seq
                    : Number(parsed.id ?? 0) || 0,
                type: String(data.type ?? parsed.event),
                data:
                  data.data && typeof data.data === 'object'
                    ? (data.data as Record<string, unknown>)
                    : {},
              })
            }
          }
        }
        boundary = buffer.indexOf('\n\n')
      }
    }
  } finally {
    reader.releaseLock()
  }
  return closed
}
