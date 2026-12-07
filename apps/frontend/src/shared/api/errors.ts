export type ApiErrorCode =
  | 'network'
  | 'timeout'
  | 'aborted'
  | 'invalid_response'
  | 'http_error'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'validation_error'
  | 'rate_limited'
  | 'server_error'
  | (string & {})

export type ApiErrorOptions = {
  status?: number
  code?: ApiErrorCode
  requestId?: string
  details?: unknown
  cause?: unknown
}

export class ApiError extends Error {
  readonly status?: number
  readonly code: ApiErrorCode
  readonly requestId?: string
  readonly details?: unknown

  constructor(message: string, options: ApiErrorOptions = {}) {
    super(message, { cause: options.cause })
    this.name = 'ApiError'
    this.status = options.status
    this.code = options.code ?? 'http_error'
    this.requestId = options.requestId
    this.details = options.details
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

type BackendErrorBody = {
  code?: unknown
  message?: unknown
  request_id?: unknown
}

function backendCode(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined
  const candidate = (body as BackendErrorBody).code
  return typeof candidate === 'string' ? candidate : undefined
}

function backendRequestId(
  body: unknown,
  header?: string | null,
): string | undefined {
  if (header) return header
  if (!body || typeof body !== 'object') return undefined
  const candidate = (body as BackendErrorBody).request_id
  return typeof candidate === 'string' ? candidate : undefined
}

function messageFor(status: number, code?: string): string {
  if (code === 'rate_limited' || status === 429)
    return '请求过于频繁，请稍后重试。'
  if (code === 'unauthenticated' || status === 401)
    return '登录状态已失效，请重新登录。'
  if (code === 'forbidden' || status === 403) return '没有权限执行此操作。'
  if (code === 'not_found' || status === 404) return '请求的资源不存在。'
  if (code === 'conflict' || status === 409)
    return '数据已发生变化，请刷新后重试。'
  if (code === 'validation_error' || status === 422)
    return '提交内容不符合要求，请检查后重试。'
  if (status >= 500) return '服务暂时不可用，请稍后重试。'
  return '操作失败，请稍后重试。'
}

export function fromResponse(
  status: number,
  body: unknown,
  requestIdHeader?: string | null,
): ApiError {
  const code = backendCode(body)
  return new ApiError(messageFor(status, code), {
    status,
    code:
      code ??
      (status === 401
        ? 'unauthenticated'
        : status === 403
          ? 'forbidden'
          : undefined),
    requestId: backendRequestId(body, requestIdHeader),
    details: body,
  })
}

export function userMessage(
  error: unknown,
  fallback = '操作失败，请稍后重试。',
): string {
  if (!isApiError(error)) return fallback
  if (error.status === undefined) return error.message
  return error.message
}
