const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'

async function request(path, options) {
  let response
  try {
    response = await fetch(`${BASE_URL}${path}`, options)
  } catch {
    // fetch only rejects on network-level failures, so this is the
    // "backend isn't running / CORS blocked it" case.
    throw new Error(`Could not reach the API at ${BASE_URL}. Is the backend running?`)
  }

  if (!response.ok) throw await describeError(response, path, options)

  return response.json()
}

/**
 * The API answers every failure with { error: { type, message } }, so surface
 * that message rather than a bare status code — it is written to be shown to
 * whoever is holding the file that failed to load.
 */
async function describeError(response, path, options) {
  let message = `${options?.method ?? 'GET'} ${path} failed: ${response.status} ${response.statusText}`
  try {
    const body = await response.json()
    if (body?.error?.message) message = body.error.message
  } catch {
    // Non-JSON error body; the status line above is the best we have.
  }
  const error = new Error(message)
  error.status = response.status
  return error
}

/** Returns the full topology document: { scale, seed, nodes, firewall_rules }. */
export function fetchSyntheticTopology(scale = 'medium') {
  return request(`/topology/synthetic?scale=${encodeURIComponent(scale)}`)
}

/** Returns { edges, paths, summary } for a topology document. */
export function analyzeTopology(topology) {
  return request('/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(topology),
  })
}

/** Returns the greedy work order for a topology under a cost budget. */
export function fetchRecommendations(topology, budget = 12) {
  return request(`/recommend?budget=${encodeURIComponent(budget)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(topology),
  })
}

/**
 * Scores a user-proposed action and returns it alongside the tool's own top
 * pick. `action` is a spec like { kind, node, cve? } — the backend resolves
 * it to a real candidate, since the UI cannot know which edges it touches.
 */
export function fetchWhatIf(topology, action, budget = 12) {
  return request(`/whatif?budget=${encodeURIComponent(budget)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...topology, action }),
  })
}

/** Uploads an Nmap XML or topology JSON file and returns the parsed topology. */
export async function uploadTopology(file) {
  const form = new FormData()
  form.append('file', file)

  let response
  try {
    response = await fetch(`${BASE_URL}/topology`, { method: 'POST', body: form })
  } catch {
    throw new Error(`Could not reach the API at ${BASE_URL}. Is the backend running?`)
  }

  if (!response.ok) throw await describeError(response, '/topology', { method: 'POST' })
  return response.json()
}

/** URL of the downloadable PDF work order for a seeded synthetic topology. */
export function exportUrl(scale, budget, seed) {
  const params = new URLSearchParams({ scale, budget: String(budget) })
  if (seed !== undefined) params.set('seed', String(seed))
  return `${BASE_URL}/export?${params}`
}

/**
 * Downloads the work order for an arbitrary topology. An imported scan has no
 * seed the GET route could regenerate from, so the document is POSTed and the
 * response saved as a blob.
 */
export async function downloadWorkOrder(topology, budget, filename) {
  const response = await fetch(`${BASE_URL}/export?budget=${encodeURIComponent(budget)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(topology),
  })
  if (!response.ok) throw await describeError(response, '/export', { method: 'POST' })

  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export { BASE_URL }
