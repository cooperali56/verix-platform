// @vitest-environment node

import { once } from 'node:events'
import { createServer } from 'node:http'

import axios from 'axios'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { createApiClient } from '@/api/client'
import { ApiError, apiErrorMessage } from '@/api/errors'
import { createI18n } from '@/i18n'

const requestId = 'cb18289d-5ab6-4ad6-a23a-1ef0cc3f41cf'
let origin: string
let requests = 0
const server = createServer((request, response) => {
  requests += 1
  if (request.url === '/api/v1/wait') return
  response.setHeader('Content-Type', 'application/json')
  response.setHeader('X-Request-ID', requestId)
  if (request.url === '/api/v1/restricted') {
    response
      .writeHead(401)
      .end(
        JSON.stringify({ code: 'unauthenticated', message: 'internal detail' }),
      )
  } else {
    response.end(
      JSON.stringify({ authorization: request.headers.authorization }),
    )
  }
})

beforeAll(async () => {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string')
    throw new Error('Test server port was not assigned')
  origin = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  server.close()
  server.closeAllConnections()
  await once(server, 'close')
})

function client() {
  const onUnauthorized = vi.fn()
  const api = createApiClient({
    authorization: () => 'Bearer test-only',
    onUnauthorized,
  })
  const adapter = axios.getAdapter('http')
  api.defaults.adapter = (config) =>
    adapter({ ...config, baseURL: origin + config.baseURL, proxy: false })
  return { api, onUnauthorized }
}

describe('Axios API client over loopback HTTP', () => {
  it('injects credentials only for accepted API paths and blocks absolute URLs', async () => {
    const { api } = client()
    expect((await api.get('/echo')).data).toEqual({
      authorization: 'Bearer test-only',
    })
    const count = requests
    await expect(api.get('https://elsewhere.invalid/')).rejects.toMatchObject({
      code: 'bad_request',
    })
    expect(requests).toBe(count)
  })

  it('maps a real 401 to localized text and notifies the session handler once', async () => {
    const { api, onUnauthorized } = client()
    const result = await api.get('/restricted').catch((error: unknown) => error)
    expect(result).toMatchObject({
      code: 'unauthenticated',
      status: 401,
      requestId,
    })
    expect(onUnauthorized).toHaveBeenCalledExactlyOnceWith(result)
    const key = apiErrorMessage(result)
    expect(createI18n('zh-CN').t(key)).toBe('请登录后重试。')
    expect(createI18n('en-US').t(key)).toBe('Sign in and try again.')
    expect(result).not.toHaveProperty('message', 'internal detail')
  })

  it('times out without retrying a POST and preserves abort cancellation', async () => {
    const { api } = client()
    const count = requests
    await expect(
      api.post('/wait', undefined, { timeout: 150 }),
    ).rejects.toMatchObject({ code: 'timeout' })
    expect(requests).toBe(count + 1)

    const pending = once(server, 'request')
    const controller = new AbortController()
    const cancellation = api
      .get('/wait', { signal: controller.signal })
      .catch((error: unknown) => error)
    await pending
    controller.abort()
    expect(axios.isCancel(await cancellation)).toBe(true)
    expect(await cancellation).not.toBeInstanceOf(ApiError)
  })
})
