import { useEffect, useState } from 'react'
import { api } from '../services/api'

export type ApiStatus = 'checking' | 'online' | 'offline'

/** Pings GET /api/health every 30 seconds. */
export function useApiStatus(): ApiStatus {
  const [status, setStatus] = useState<ApiStatus>('checking')
  useEffect(() => {
    const check = () =>
      api.health().then(() => setStatus('online')).catch(() => setStatus('offline'))
    check()
    const timer = setInterval(check, 30000)
    return () => clearInterval(timer)
  }, [])
  return status
}
