import { parseApiBaseUrl } from '@/lib/env'

export const apiBase = parseApiBaseUrl(import.meta.env.VITE_API_BASE_URL)
