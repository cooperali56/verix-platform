import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

import {
  API_PREFIX,
  parseApiBaseUrl,
  parseApiProxyTarget,
} from './src/lib/env.ts'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, [
    'VITE_',
    'VERIX_API_PROXY_TARGET',
  ])
  const base = parseApiBaseUrl(env.VITE_API_BASE_URL)
  const target = parseApiProxyTarget(
    env.VERIX_API_PROXY_TARGET ?? 'http://127.0.0.1:8000',
  )
  return {
    plugins: [tanstackRouter({ target: 'react' }), react(), tailwindcss()],
    server: {
      proxy: {
        [`^${base}(?:/|$)`]: {
          target,
          ws: true,
          rewrite: (path) => API_PREFIX + path.slice(base.length),
        },
      },
    },
    resolve: { alias: { '@': resolve(import.meta.dirname, 'src') } },
  }
})
