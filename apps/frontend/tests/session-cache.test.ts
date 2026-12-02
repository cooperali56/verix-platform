// @vitest-environment node

import axios, { AxiosError, type AxiosAdapter } from 'axios'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { apiClient, createApiClient } from '@/api/client'
import { queryClientFor } from '@/app/query-client'
import {
  refreshSession,
  signIn,
  signOut,
  useSession,
} from '@/features/auth/session'

const credentials = { username: 'fixture', password: 'fixture' }
const profileKey = ['account', 'profile'] as const
const nextGrant = {
  user: { id: 'first' },
  expires_in: 60,
  access_token: 'fixture-first',
}
const grant = vi.fn()
const authAdapter: AxiosAdapter = async (config) => ({
  data: config.url === '/identity/logout' ? undefined : await grant(config.url),
  config,
  headers: {},
  status: 200,
  statusText: 'OK',
})

vi.mock('@/api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/client')>()
  return {
    ...actual,
    createApiClient: (session?: Parameters<typeof createApiClient>[0]) => {
      const client = actual.createApiClient(session)
      if (!session) client.defaults.adapter = (config) => authAdapter(config)
      return client
    },
  }
})

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((settle) => {
    resolve = settle
  })
  return { promise, resolve }
}

beforeEach(() => {
  vi.stubGlobal('BroadcastChannel', undefined)
  grant.mockReset().mockResolvedValue(nextGrant)
})

afterEach(async () => {
  await signOut()
  vi.unstubAllGlobals()
})

it('clears cache on logout and gives a different identity a fresh cache', async () => {
  await signIn(credentials)
  const previous = queryClientFor(useSession.getState().scope)
  previous.setQueryData(profileKey, { id: 'first' })
  await signOut()
  expect(previous.getQueryData(profileKey)).toBeUndefined()
  expect(useSession.getState().session.kind).toBe('anonymous')

  grant.mockResolvedValue({ ...nextGrant, user: { id: 'second' } })
  await signIn(credentials)
  expect(queryClientFor(useSession.getState().scope)).not.toBe(previous)
  expect(
    queryClientFor(useSession.getState().scope).getQueryData(profileKey),
  ).toBeUndefined()
})

it('cancels late query responses and never delivers them to the next session', async () => {
  await signIn(credentials)
  const oldScope = useSession.getState().scope
  const previous = queryClientFor(oldScope)
  const response = deferred<{ id: string }>()
  const adapter: AxiosAdapter = async (config) => ({
    config,
    data: await response.promise,
    headers: {},
    status: 200,
    statusText: 'OK',
  })
  const pending = previous
    .fetchQuery({
      queryKey: profileKey,
      queryFn: async () =>
        (await apiClient.get('/identity/me', { adapter })).data,
    })
    .catch((error: unknown) => error)
  await signIn(credentials)
  const current = queryClientFor(useSession.getState().scope)
  current.setQueryData(profileKey, { id: 'second' })
  response.resolve({ id: 'first' })
  await expect(pending).resolves.toBeInstanceOf(Error)
  expect(oldScope.aborted).toBe(true)
  expect(previous.getQueryData(profileKey)).toBeUndefined()
  expect(current.getQueryData(profileKey)).toEqual({ id: 'second' })
})

it('ignores a delayed unauthorized response from the previous identity', async () => {
  const controller = new AbortController()
  const onUnauthorized = vi.fn()
  const client = createApiClient({
    scope: () => controller.signal,
    onUnauthorized,
  })
  const response = deferred<void>()
  const adapter: AxiosAdapter = async (config) => {
    await response.promise
    throw new AxiosError('Unauthorized', undefined, config, undefined, {
      data: {},
      config,
      headers: {},
      status: 401,
      statusText: 'Unauthorized',
    })
  }
  const pending = client
    .get('/identity/me', { adapter })
    .catch((error: unknown) => error)
  controller.abort()
  response.resolve(undefined)
  expect(axios.isCancel(await pending)).toBe(true)
  expect(onUnauthorized).not.toHaveBeenCalled()
})

it('preserves the cache for the current identity and refetches an invalidated key', async () => {
  await signIn(credentials)
  const scope = useSession.getState().scope
  const cache = queryClientFor(scope)
  const queryFn = vi
    .fn()
    .mockResolvedValueOnce({ id: 'first' })
    .mockResolvedValueOnce({ id: 'updated' })
  const query = { queryKey: profileKey, queryFn }
  await cache.fetchQuery(query)
  await refreshSession()
  expect(useSession.getState().scope).toBe(scope)
  await cache
    .getMutationCache()
    .build(cache, {
      mutationFn: async () => undefined,
      onSuccess: () => cache.invalidateQueries({ queryKey: profileKey }),
    })
    .execute(undefined)
  expect(await cache.fetchQuery(query)).toEqual({ id: 'updated' })
  expect(queryFn).toHaveBeenCalledTimes(2)
})

it('clears protected data when refresh expires', async () => {
  await signIn(credentials)
  const scope = useSession.getState().scope
  const cache = queryClientFor(scope)
  cache.setQueryData(profileKey, { id: 'first' })
  grant.mockImplementationOnce(async () => {
    const config = { headers: new axios.AxiosHeaders() }
    throw new AxiosError('Unauthorized', undefined, config, undefined, {
      config,
      data: {},
      headers: {},
      status: 401,
      statusText: 'Unauthorized',
    })
  })
  await refreshSession()
  expect(useSession.getState().session).toEqual({
    kind: 'anonymous',
    expired: true,
  })
  expect(scope.aborted).toBe(true)
  expect(cache.getQueryData(profileKey)).toBeUndefined()
})
