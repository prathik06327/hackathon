/**
 * Base URL for the FastAPI backend. Override with VITE_API_URL in a .env file
 * when the API is not on the default local port.
 */
export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
).replace(/\/$/, '')

export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

/** Fetch that gives up after `timeoutMs` instead of hanging on a dead host. */
export async function fetchWithTimeout(
  path: string,
  timeoutMs = 4000,
  init?: RequestInit,
): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(apiUrl(path), { ...init, signal: controller.signal })
  } finally {
    window.clearTimeout(timer)
  }
}
