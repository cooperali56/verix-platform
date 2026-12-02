import { queryOptions } from '@tanstack/react-query'

import { ApiError } from '@/api/errors'
import { apiClient } from '@/api/client'
import type { components, paths } from '@/api/generated/schema'

type HealthResponse =
  paths['/api/v1/system/health']['get']['responses'][200]['content']['application/json']
type Heartbeat = components['schemas']['Heartbeat']

export const healthDependencies = ['postgres', 'redis', 'rabbitmq'] as const

function isHealthResponse(value: unknown): value is HealthResponse {
  if (
    !value ||
    typeof value !== 'object' ||
    !('status' in value) ||
    !('dependencies' in value)
  )
    return false
  const { status, dependencies } = value
  return (
    (status === 'ready' || status === 'unavailable') &&
    dependencies !== null &&
    typeof dependencies === 'object' &&
    healthDependencies.every(
      (key) => typeof Reflect.get(dependencies, key) === 'boolean',
    )
  )
}

export const healthQuery = queryOptions({
  queryKey: ['system', 'health'],
  queryFn: async ({ signal }) => {
    const { data } = await apiClient.get<unknown>('/system/health', {
      signal,
    })
    if (!isHealthResponse(data)) throw new ApiError('http_error')
    return data
  },
  retry: false,
  staleTime: 5_000,
  refetchInterval: 10_000,
})

export function isHeartbeat(data: string): boolean {
  try {
    const value: unknown = JSON.parse(data)
    if (!value || typeof value !== 'object' || !('sent_at' in value))
      return false
    const heartbeat = value as Partial<Heartbeat>
    return (
      typeof heartbeat.sent_at === 'string' &&
      Number.isFinite(Date.parse(heartbeat.sent_at))
    )
  } catch {
    return false
  }
}
