import { afterEach, describe, expect, it, vi } from 'vitest'

import { consumeRunStream } from '@/modules/ai-hub/builder/builder-stream'
import { ApiError } from '@/shared/api'

function streamResponse(chunks: string[]): Response {
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
  return new Response(stream, {
    status: 200,
    headers: { 'content-type': 'text/event-stream' },
  })
}

describe('builder SSE parser', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('parses split chunks, dedupes nothing at parser level and closes on sentinel', async () => {
    const body = [
      'event: run.created\nid: 1\ndata: {"run_id":"r1","seq":1,"type":"run.created","data":{"kind":"builder"}}\n\n',
      'event: asset.created\nid: 2\ndata: {"run_id":"r1","seq":2,"type":"asset.created","data":{"asset_id":"a1"}}\n\n',
      'event: stream.closed\ndata: {"run_id":"r1","status":"succeeded"}\n\n',
    ]
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      streamResponse([
        body[0]!.slice(0, 20),
        body[0]!.slice(20),
        body[1]!,
        body[2]!,
      ]),
    )
    const events: Array<{ seq: number; type: string }> = []
    let closed: { status: string } | null = null
    await consumeRunStream({
      projectId: 'p1',
      runId: 'r1',
      after: 0,
      signal: new AbortController().signal,
      onEvent: (event) => events.push({ seq: event.seq, type: event.type }),
      onClose: (close) => {
        closed = close
      },
    })
    expect(events).toEqual([
      { seq: 1, type: 'run.created' },
      { seq: 2, type: 'asset.created' },
    ])
    expect(closed).toEqual({ runId: 'r1', status: 'succeeded' })
  })

  it('returns false when the body ends without stream.closed', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      streamResponse([
        'event: run.started\nid: 1\ndata: {"run_id":"r1","seq":1,"type":"run.started","data":{}}\n\n',
      ]),
    )
    const events: number[] = []
    const closed = await consumeRunStream({
      projectId: 'p1',
      runId: 'r1',
      after: 0,
      signal: new AbortController().signal,
      onEvent: (event) => events.push(event.seq),
      onClose: () => undefined,
    })
    expect(closed).toBe(false)
    expect(events).toEqual([1])
  })

  it('throws an ApiError for a non-SSE HTTP failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ code: 'forbidden' }), {
        status: 403,
        headers: { 'content-type': 'application/json' },
      }),
    )
    await expect(
      consumeRunStream({
        projectId: 'p1',
        runId: 'r1',
        after: 0,
        signal: new AbortController().signal,
        onEvent: () => undefined,
        onClose: () => undefined,
      }),
    ).rejects.toBeInstanceOf(ApiError)
  })
})
