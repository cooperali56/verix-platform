import { QueryClient } from '@tanstack/react-query'

const clients = new WeakMap<AbortSignal, QueryClient>()

export function queryClientFor(scope: AbortSignal) {
  let client = clients.get(scope)
  if (!client) {
    client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
    })
    const ownedClient = client
    scope.addEventListener('abort', () => ownedClient.clear(), { once: true })
    clients.set(scope, client)
  }
  return client
}
