import axios, { CanceledError, type AxiosError } from 'axios'

import { ApiError, responseError } from './errors'
import { apiBase } from './paths'
import { sessionSignal } from './session-scope'

type SessionHandlers = {
  scope?: () => AbortSignal
  authorization?: () => string | undefined
  onForbidden?: () => void
  onUnauthorized?: (error: ApiError) => void
}

export function createApiClient(session: SessionHandlers = {}) {
  const client = axios.create({
    baseURL: apiBase,
    timeout: 5_000,
    allowAbsoluteUrls: false,
    headers: { Accept: 'application/json' },
  })

  const scopes = new WeakMap<object, AbortSignal>()
  client.interceptors.request.use(
    (request) => {
      if (
        request.baseURL !== apiBase ||
        !/^\/[\w-]+(?:[./][\w-]+)*$/.test(request.url ?? '')
      ) {
        throw new ApiError('bad_request')
      }
      const scope = session.scope?.()
      if (scope) {
        scopes.set(request, scope)
        request.signal = request.signal
          ? AbortSignal.any([request.signal as AbortSignal, scope])
          : scope
      }
      const authorization = session.authorization?.()
      if (authorization) request.headers.set('Authorization', authorization)
      return request
    },
    (error: unknown) => {
      throw error
    },
    { synchronous: true },
  )

  client.interceptors.response.use(
    (response) => {
      if (scopes.get(response.config)?.aborted) throw new CanceledError()
      return response
    },
    (error: unknown) => {
      if (axios.isCancel(error) || error instanceof ApiError) throw error
      if (!axios.isAxiosError(error)) throw new ApiError('http_error')
      if (error.config && scopes.get(error.config)?.aborted)
        throw new CanceledError()
      const { code, response } = error as AxiosError<unknown>
      if (!response)
        throw new ApiError(
          code === 'ECONNABORTED' || code === 'ETIMEDOUT'
            ? 'timeout'
            : 'network',
        )
      const mapped = responseError(
        response.status,
        response.data,
        response.headers['x-request-id'],
      )
      if (response.status === 403) session.onForbidden?.()
      if (response.status === 401) session.onUnauthorized?.(mapped)
      throw mapped
    },
  )

  return client
}

const appSession: SessionHandlers = { scope: sessionSignal }
export const apiClient = createApiClient(appSession)

export function configureApiSession(handlers: SessionHandlers) {
  Object.assign(appSession, handlers)
}

export function getApiSession(): Readonly<SessionHandlers> {
  return appSession
}
