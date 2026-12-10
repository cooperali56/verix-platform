import { useEffect, useRef, useState } from 'react'

import { authSession } from '@/modules/auth'
import { isApiError, userMessage } from '@/shared/api'

import {
  consumeRunStream,
  type RunStreamEvent,
  type StreamClose,
} from './builder-stream'

export type RunStreamPhase =
  'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed' | 'failed'

export type RunStreamState = {
  phase: RunStreamPhase
  events: RunStreamEvent[]
  lastSeq: number
  closeStatus: string | null
  error: string | null
  attempts: number
}

const INITIAL: RunStreamState = {
  phase: 'idle',
  events: [],
  lastSeq: 0,
  closeStatus: null,
  error: null,
  attempts: 0,
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer)
        reject(new DOMException('aborted', 'AbortError'))
      },
      { once: true },
    )
  })
}

export type UseRunStreamOptions = {
  projectId: string
  runId: string | null
  path?: 'builder' | 'run'
  enabled?: boolean
  onTerminal?: (close: StreamClose) => void
}

export function useRunStream({
  projectId,
  runId,
  path = 'builder',
  enabled = true,
  onTerminal,
}: UseRunStreamOptions): RunStreamState {
  const [state, setState] = useState<RunStreamState>(INITIAL)
  const terminalRef = useRef(onTerminal)
  terminalRef.current = onTerminal

  useEffect(() => {
    if (!enabled || !runId) {
      setState(INITIAL)
      return
    }

    const controller = new AbortController()
    let disposed = false
    let lastSeq = 0
    let attempts = 0
    const seen = new Set<number>()

    setState({ ...INITIAL, phase: 'connecting' })

    async function connect(): Promise<void> {
      try {
        setState((current) => ({
          ...current,
          phase: attempts === 0 ? 'connecting' : 'reconnecting',
          error: null,
        }))
        const closed = await consumeRunStream({
          projectId,
          runId: runId as string,
          after: lastSeq,
          path,
          signal: controller.signal,
          onEvent: (event) => {
            if (disposed) return
            if (event.seq > 0) {
              if (seen.has(event.seq)) return
              seen.add(event.seq)
              lastSeq = Math.max(lastSeq, event.seq)
            }
            setState((current) => ({
              ...current,
              phase: 'open',
              events: [...current.events, event],
              lastSeq,
            }))
          },
          onClose: (close) => {
            if (disposed) return
            setState((current) => ({
              ...current,
              phase: 'closed',
              closeStatus: close.status,
              lastSeq,
            }))
            terminalRef.current?.(close)
          },
          onComment: () => {
            if (disposed) return
            setState((current) =>
              current.phase === 'open'
                ? current
                : { ...current, phase: 'open' },
            )
          },
        })
        if (disposed || closed) return
        throw new Error('事件流在终态前结束')
      } catch (error) {
        if (disposed || controller.signal.aborted) return
        if (isApiError(error) && error.status === 401 && attempts === 0) {
          attempts += 1
          try {
            await authSession.refresh()
          } catch {
            setState((current) => ({
              ...current,
              phase: 'failed',
              error: '登录状态已失效，请重新登录。',
            }))
            return
          }
          if (disposed) return
          await connect()
          return
        }
        if (
          isApiError(error) &&
          (error.status === 403 || error.status === 404)
        ) {
          setState((current) => ({
            ...current,
            phase: 'failed',
            error: userMessage(error),
          }))
          return
        }
        attempts += 1
        if (attempts > 5) {
          setState((current) => ({
            ...current,
            phase: 'failed',
            error: '事件流连接中断，未能恢复。',
            attempts,
          }))
          return
        }
        setState((current) => ({
          ...current,
          phase: 'reconnecting',
          attempts,
          error: '事件流连接中断，正在恢复…',
        }))
        try {
          await delay(
            Math.min(1_000 * 2 ** (attempts - 1), 8_000),
            controller.signal,
          )
        } catch {
          return
        }
        if (disposed) return
        await connect()
      }
    }

    void connect()
    return () => {
      disposed = true
      controller.abort()
    }
  }, [enabled, path, projectId, runId])

  return state
}
