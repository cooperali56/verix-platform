import { describe, expect, it, vi } from 'vitest'

import { createApiClient, normalizeBaseUrl } from '@/shared/api/client'
import { ApiError } from '@/shared/api/errors'

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })
}

describe('API client', () => {
  it('sends same-origin requests with auth and CSRF headers', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ ok: true }))
    const client = createApiClient({
      baseUrl: '/api/v1',
      getAccessToken: () => 'access-token',
      fetchImpl: fetchMock as unknown as typeof fetch,
    })

    const result = await client.request<{ ok: boolean }>('/identity/me')
    expect(result).toEqual({ ok: true })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe('/api/v1/identity/me')
    expect((init.headers as Headers).get('Authorization')).toBe(
      'Bearer access-token',
    )
    expect((init.headers as Headers).get('X-Verix-CSRF')).toBeNull()

    await client.request('/identity/login', {
      method: 'POST',
      body: { username: 'a' },
    })
    const [, postInit] = fetchMock.mock.calls[1] as unknown as [
      string,
      RequestInit,
    ]
    expect((postInit.headers as Headers).get('X-Verix-CSRF')).toBe('1')
    expect(postInit.body).toBe(JSON.stringify({ username: 'a' }))
  })

  it('returns undefined for empty responses', async () => {
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: vi.fn(
        async () => new Response(null, { status: 204 }),
      ) as unknown as typeof fetch,
    })
    await expect(client.request('/identity/logout')).resolves.toBeUndefined()
  })

  it('maps backend errors and calls the forbidden hook', async () => {
    const onForbidden = vi.fn()
    const client = createApiClient({
      baseUrl: '/api/v1',
      onForbidden,
      fetchImpl: vi.fn(async () =>
        jsonResponse(
          { code: 'forbidden', message: 'Forbidden', request_id: 'req-42' },
          403,
        ),
      ) as unknown as typeof fetch,
    })

    const error = (await client
      .request('/identity/users')
      .catch((value) => value)) as ApiError
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(403)
    expect(error.code).toBe('forbidden')
    expect(error.requestId).toBe('req-42')
    expect(onForbidden).toHaveBeenCalledTimes(1)
  })

  it('calls the unauthorized hook for 401 responses', async () => {
    const onUnauthorized = vi.fn()
    const client = createApiClient({
      baseUrl: '/api/v1',
      onUnauthorized,
      fetchImpl: vi.fn(async () =>
        jsonResponse({ code: 'unauthenticated' }, 401),
      ) as unknown as typeof fetch,
    })

    await expect(client.request('/identity/me')).rejects.toBeInstanceOf(
      ApiError,
    )
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('maps aborted requests to a stable error code', async () => {
    const controller = new AbortController()
    controller.abort()
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: vi.fn(async () => {
        throw new DOMException('Aborted', 'AbortError')
      }) as unknown as typeof fetch,
    })

    const error = (await client
      .request('/identity/me', { signal: controller.signal })
      .catch((value) => value)) as ApiError
    expect(error.code).toBe('aborted')
  })

  it('rejects unsafe API paths and base URLs', async () => {
    expect(() => normalizeBaseUrl('https://example.com/api')).toThrow()
    const client = createApiClient({
      baseUrl: '/api/v1',
      fetchImpl: vi.fn() as unknown as typeof fetch,
    })
    await expect(client.request('//example.com')).rejects.toBeInstanceOf(
      ApiError,
    )
  })
})
