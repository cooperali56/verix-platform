import { ApiError, fromResponse } from './errors'

export type SessionHooks = {
  getAccessToken?: () => string | undefined
  onUnauthorized?: (error: ApiError) => void
  onForbidden?: (error: ApiError) => void
}

export type ApiClientOptions = SessionHooks & {
  baseUrl?: string
  fetchImpl?: typeof fetch
}

export type ApiRequestOptions = Omit<RequestInit, 'body' | 'signal'> & {
  body?: unknown
  signal?: AbortSignal
  timeoutMs?: number
  auth?: boolean
  handleSession?: boolean
}

export type ApiClient = {
  request: <T>(path: string, options?: ApiRequestOptions) => Promise<T>
  readonly baseUrl: string
}

const DEFAULT_BASE_URL = '/api/v1'
const DEFAULT_TIMEOUT_MS = 15_000
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function normalizeBaseUrl(value: string | undefined): string {
  const base = (value ?? DEFAULT_BASE_URL).trim()
  if (!base.startsWith('/') || base.startsWith('//')) {
    throw new Error('VITE_API_BASE_URL must be a same-origin absolute path.')
  }
  return base.replace(/\/+$/, '') || '/'
}

function isJsonResponse(response: Response): boolean {
  return (
    response.headers.get('content-type')?.includes('application/json') ?? false
  )
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return undefined
  if (isJsonResponse(response)) {
    try {
      return await response.json()
    } catch (error) {
      throw new ApiError('服务返回了无法解析的数据。', {
        status: response.status,
        code: 'invalid_response',
        cause: error,
      })
    }
  }
  return response.text()
}

function abortError(error: unknown): ApiError {
  if (error instanceof DOMException && error.name === 'TimeoutError') {
    return new ApiError('请求超时，请稍后重试。', {
      code: 'timeout',
      cause: error,
    })
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return new ApiError('请求已取消。', { code: 'aborted', cause: error })
  }
  return new ApiError('网络连接失败，请检查网络后重试。', {
    code: 'network',
    cause: error,
  })
}

export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  const baseUrl = normalizeBaseUrl(
    options.baseUrl ?? import.meta.env.VITE_API_BASE_URL,
  )
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  if (!fetchImpl) throw new Error('A fetch implementation is required.')

  async function request<T>(
    path: string,
    requestOptions: ApiRequestOptions = {},
  ): Promise<T> {
    if (!path.startsWith('/') || path.startsWith('//')) {
      throw new ApiError('API 路径必须是以 / 开头的相对路径。', {
        code: 'invalid_response',
      })
    }

    const method = (requestOptions.method ?? 'GET').toUpperCase()
    const headers = new Headers(requestOptions.headers)
    headers.set('Accept', 'application/json')
    if (UNSAFE_METHODS.has(method)) headers.set('X-Verix-CSRF', '1')
    if (requestOptions.body !== undefined)
      headers.set('Content-Type', 'application/json')
    if (requestOptions.auth !== false) {
      const token = options.getAccessToken?.()
      if (token) headers.set('Authorization', `Bearer ${token}`)
    }

    const timeoutMs = requestOptions.timeoutMs ?? DEFAULT_TIMEOUT_MS
    const timeoutSignal = AbortSignal.timeout(timeoutMs)
    const signal = requestOptions.signal
      ? AbortSignal.any([requestOptions.signal, timeoutSignal])
      : timeoutSignal

    let response: Response
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        ...requestOptions,
        method,
        headers,
        signal,
        credentials: 'same-origin',
        body:
          requestOptions.body === undefined
            ? undefined
            : JSON.stringify(requestOptions.body),
      })
    } catch (error) {
      throw abortError(error)
    }

    const body = await readBody(response)

    if (!response.ok) {
      const error = fromResponse(
        response.status,
        body,
        response.headers.get('x-request-id'),
      )
      if (requestOptions.handleSession !== false) {
        if (response.status === 401) options.onUnauthorized?.(error)
        if (response.status === 403) options.onForbidden?.(error)
      }
      throw error
    }

    return body as T
  }

  return { request, baseUrl }
}

const sharedSession: SessionHooks = {}
export const apiClient = createApiClient(sharedSession)

export function configureApiSession(next: SessionHooks) {
  Object.assign(sharedSession, next)
}

export { apiClient as default }
