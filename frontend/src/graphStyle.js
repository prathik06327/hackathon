// One palette shared by the graph canvas and the legend, so the two can
// never drift apart.
export const ZONE_STYLE = {
  it: { label: 'IT', background: '#dbeafe', border: '#2563eb' },
  dmz: { label: 'DMZ', background: '#fef3c7', border: '#d97706' },
  supervisory: { label: 'Supervisory', background: '#ede9fe', border: '#7c3aed' },
  control: { label: 'Control', background: '#ccfbf1', border: '#0d9488' },
  field: { label: 'Field', background: '#e2e8f0', border: '#475569' },
}

export const TARGET_STYLE = { background: '#fee2e2', border: '#dc2626' }
export const ATTACK_EDGE_COLOR = '#dc2626'
export const IDLE_EDGE_COLOR = '#cbd5e1'

/** Canonical id for an edge. Used as the vis-network DataSet key too. */
export function edgeKey(edge) {
  return `${edge.from}->${edge.to}`
}

/**
 * Map each edge that appears in at least one attack path to the likelihood
 * of the best path through it. An edge on a high-probability path is drawn
 * thicker, so the most dangerous route reads at a glance.
 */
export function buildPathEdgeIndex(paths) {
  const index = new Map()
  for (const path of paths) {
    for (const edge of path.edges) {
      const key = edgeKey(edge)
      const best = index.get(key)
      if (best === undefined || path.likelihood > best) {
        index.set(key, path.likelihood)
      }
    }
  }
  return index
}

/**
 * A path dies the moment any single edge on it is removed, so surviving
 * paths are those with no removed edge. This is what lets the canvas
 * recolor instantly on Apply without another round trip to the backend.
 */
export function livePaths(paths, removedEdges) {
  if (removedEdges.size === 0) return paths
  return paths.filter((path) => !path.edges.some((edge) => removedEdges.has(edgeKey(edge))))
}
