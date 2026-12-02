import type { components } from './generated/schema'

type ServerCode = components['schemas']['ErrorCode']
const messages = {
  bad_request: 'badRequest',
  unauthenticated: 'unauthenticated',
  forbidden: 'forbidden',
  not_found: 'notFound',
  method_not_allowed: 'methodNotAllowed',
  conflict: 'conflict',
  validation_error: 'validationError',
  rate_limited: 'rateLimited',
  http_error: 'requestFailed',
  service_unavailable: 'serviceUnavailable',
  internal_error: 'internalError',
} as const satisfies Record<ServerCode, string>

export type ApiErrorCode = ServerCode | 'network' | 'timeout'

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    readonly status?: number,
    readonly requestId?: string,
  ) {
    super(code)
    this.name = 'ApiError'
  }
}

export function apiErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return 'requestFailed'
  if (error.code === 'timeout') return 'requestTimeout'
  if (error.code === 'network') return 'serviceUnavailable'
  return messages[error.code]
}

export function responseError(
  status: number,
  body: unknown,
  header: unknown,
): ApiError {
  const code =
    body && typeof body === 'object' && 'code' in body ? body.code : undefined
  const fallback =
    status === 401
      ? 'unauthenticated'
      : status === 403
        ? 'forbidden'
        : [502, 503, 504].includes(status)
          ? 'service_unavailable'
          : 'http_error'
  const requestId =
    typeof header === 'string' && /^[0-9a-f-]{36}$/i.test(header)
      ? header
      : undefined
  return new ApiError(
    typeof code === 'string' && Object.hasOwn(messages, code)
      ? (code as ServerCode)
      : fallback,
    status,
    requestId,
  )
}
