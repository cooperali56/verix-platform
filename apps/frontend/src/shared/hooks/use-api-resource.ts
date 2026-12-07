import { useCallback, useEffect, useRef, useState } from 'react'

import { ApiError, isApiError } from '@/shared/api'

export type ApiResourceState<T> =
  | { status: 'idle'; data?: undefined; error?: undefined }
  | { status: 'loading'; data?: T; error?: undefined }
  | { status: 'success'; data: T; error?: undefined }
  | { status: 'error'; data?: T; error: ApiError }

export type ApiResource<T> = ApiResourceState<T> & {
  reload: () => void
}

/**
 * Small, cancellable resource hook for pages that need a couple of read-only
 * endpoints. Server cache ownership is intentionally deferred to the phase
 * where multiple pages need shared queries.
 */
export function useApiResource<T>(
  key: string,
  loader: (signal: AbortSignal) => Promise<T>,
  enabled = true,
): ApiResource<T> {
  const [state, setState] = useState<ApiResourceState<T>>(
    enabled ? { status: 'loading' } : { status: 'idle' },
  )
  const [nonce, setNonce] = useState(0)
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  useEffect(() => {
    if (!enabled) {
      setState({ status: 'idle' })
      return
    }

    const controller = new AbortController()
    setState((current) => ({ status: 'loading', data: current.data }))

    loaderRef
      .current(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        setState({ status: 'success', data })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        if (isApiError(error) && error.code === 'aborted') return
        setState((current) => ({
          status: 'error',
          data: current.data,
          error: isApiError(error) ? error : new ApiError('请求失败'),
        }))
      })

    return () => controller.abort()
  }, [key, enabled, nonce])

  const reload = useCallback(() => {
    setNonce((current) => current + 1)
  }, [])

  return { ...state, reload }
}
