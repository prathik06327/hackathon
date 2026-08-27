import { useCallback, useEffect, useRef, useState } from 'react'

import { API_BASE_URL, fetchWithTimeout } from '@/lib/api'

export type BackendState = 'checking' | 'online' | 'offline'

export interface BackendStatus {
  state: BackendState
  /** Round-trip time of the last successful probe, in milliseconds. */
  latencyMs: number | null
  /** Why the last probe failed, for the tooltip. */
  error: string | null
  lastCheckedAt: Date | null
  baseUrl: string
  refresh: () => void
}

const POLL_INTERVAL_MS = 15_000

/**
 * Polls the backend's /health endpoint so the UI can show whether the API is
 * reachable. Re-probes immediately when the tab regains focus or the browser
 * comes back online, so a returning user never stares at a stale badge.
 */
export function useBackendStatus(intervalMs = POLL_INTERVAL_MS): BackendStatus {
  const [state, setState] = useState<BackendState>('checking')
  const [latencyMs, setLatencyMs] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null)
  const mounted = useRef(true)

  const probe = useCallback(async () => {
    const started = performance.now()
    try {
      const response = await fetchWithTimeout('/health')
      if (!mounted.current) return
      if (!response.ok) {
        setState('offline')
        setError(`Health check returned HTTP ${response.status}`)
      } else {
        setState('online')
        setLatencyMs(Math.round(performance.now() - started))
        setError(null)
      }
    } catch (err) {
      if (!mounted.current) return
      setState('offline')
      setLatencyMs(null)
      setError(
        err instanceof DOMException && err.name === 'AbortError'
          ? 'Health check timed out'
          : 'Could not reach the API',
      )
    } finally {
      if (mounted.current) setLastCheckedAt(new Date())
    }
  }, [])

  const refresh = useCallback(() => {
    setState('checking')
    void probe()
  }, [probe])

  useEffect(() => {
    mounted.current = true
    void probe()

    const timer = window.setInterval(() => void probe(), intervalMs)
    const onWake = () => {
      if (document.visibilityState === 'visible') void probe()
    }
    document.addEventListener('visibilitychange', onWake)
    window.addEventListener('online', onWake)

    return () => {
      mounted.current = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onWake)
      window.removeEventListener('online', onWake)
    }
  }, [probe, intervalMs])

  return { state, latencyMs, error, lastCheckedAt, baseUrl: API_BASE_URL, refresh }
}
