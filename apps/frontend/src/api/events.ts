import { ApiError, responseError } from './errors'
import { apiBase } from './paths'
import { getApiSession } from './client'
import { sessionSignal } from './session-scope'

const heartbeatTimeoutMs = 25_000

export function subscribeToEvents(
  path: '/system/events' | '/tasks/events',
  handlers: { onMessage: (data: string) => void; onDisconnect: () => void },
) {
  const scope = sessionSignal()
  let controller: AbortController
  let retry: ReturnType<typeof setTimeout> | undefined
  let watchdog: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  let delay = 1_000

  function waitForHeartbeat() {
    clearTimeout(watchdog)
    watchdog = setTimeout(() => controller.abort(), heartbeatTimeoutMs)
  }

  async function connect() {
    controller = new AbortController()
    waitForHeartbeat()
    try {
      const { authorization, onUnauthorized, onForbidden } = getApiSession()
      const token = authorization?.()
      if (!token) throw new ApiError('unauthenticated', 401)
      const response = await fetch(apiBase + path, {
        headers: { Accept: 'text/event-stream', Authorization: token },
        signal: AbortSignal.any([controller.signal, scope]),
        redirect: 'error',
      })
      if (scope.aborted || stopped) return
      if (!response.ok) {
        const error = responseError(
          response.status,
          null,
          response.headers.get('X-Request-ID'),
        )
        if (response.status === 401) onUnauthorized?.(error)
        if (response.status === 403) onForbidden?.()
        await response.body?.cancel()
        throw error
      }
      if (
        !response.body ||
        !response.headers.get('Content-Type')?.startsWith('text/event-stream')
      )
        throw new ApiError('http_error')
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader()
      let buffer = ''
      try {
        while (!stopped && !scope.aborted) {
          const { done, value } = await reader.read()
          if (done || scope.aborted || stopped) break
          buffer += value
          let boundary: RegExpExecArray | null
          while (
            !stopped &&
            !scope.aborted &&
            (boundary = /\r?\n\r?\n/.exec(buffer))
          ) {
            const frame = buffer.slice(0, boundary.index)
            buffer = buffer.slice(boundary.index + boundary[0].length)
            const data = frame
              .split(/\r?\n/)
              .filter((line) => line.startsWith('data:'))
              .map((line) => line.slice(5).replace(/^ /, ''))
              .join('\n')
            if (!data) continue
            delay = 1_000
            waitForHeartbeat()
            handlers.onMessage(data)
          }
          if (buffer.length > 65_536) break
        }
      } finally {
        await reader.cancel().catch(() => undefined)
        reader.releaseLock()
      }
    } catch {
      // A closed stream or rejected authorization uses the same reconnect backoff.
    } finally {
      clearTimeout(watchdog)
      controller.abort()
      if (!stopped && !scope.aborted) {
        handlers.onDisconnect()
        retry = setTimeout(() => void connect(), delay)
        delay = Math.min(delay * 2, 10_000)
      }
    }
  }

  function stop() {
    stopped = true
    controller.abort()
    clearTimeout(retry)
    clearTimeout(watchdog)
    scope.removeEventListener('abort', stop)
  }

  scope.addEventListener('abort', stop, { once: true })
  void connect()
  return stop
}
