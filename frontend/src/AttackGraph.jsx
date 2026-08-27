import { useEffect, useRef } from 'react'
import { DataSet, Network } from 'vis-network/standalone'
import {
  ATTACK_EDGE_COLOR,
  IDLE_EDGE_COLOR,
  TARGET_STYLE,
  ZONE_STYLE,
  buildPathEdgeIndex,
  edgeKey,
} from './graphStyle'

// Purdue ordering drives the hierarchical layout: IT at the top, field
// devices at the bottom, so an attack path reads downward.
const ZONE_LEVEL = { it: 0, dmz: 1, supervisory: 2, control: 3, field: 4 }

const FADE_MS = 450

const OPTIONS = {
  layout: {
    hierarchical: {
      enabled: true,
      direction: 'UD',
      sortMethod: 'directed',
      levelSeparation: 150,
      nodeSpacing: 130,
    },
  },
  physics: false,
  interaction: { hover: true, dragNodes: true, tooltipDelay: 150 },
  nodes: { shape: 'box', margin: 8, font: { size: 12 } },
  edges: {
    arrows: { to: { enabled: true, scaleFactor: 0.5 } },
    smooth: { type: 'cubicBezier', forceDirection: 'vertical', roundness: 0.4 },
  },
}

function nodeTooltip(node) {
  const lines = [`zone: ${node.zone}`]
  if (node.is_entry_point) lines.push('ENTRY POINT')
  if (node.is_target) lines.push('TARGET')
  for (const s of node.services) {
    lines.push(`${s.name}${s.port ? `:${s.port}` : ''}${s.cve ? ` — ${s.cve}` : ''}`)
  }
  return lines.join('\n')
}

function toVisNodes(nodes) {
  return nodes.map((node) => {
    const zone = ZONE_STYLE[node.zone] ?? ZONE_STYLE.field
    return {
      id: node.id,
      label: node.id,
      level: ZONE_LEVEL[node.zone] ?? 0,
      title: nodeTooltip(node),
      // Targets break out of the zone palette entirely — a red diamond is
      // meant to be the one thing you spot before anything else.
      shape: node.is_target ? 'diamond' : 'box',
      size: node.is_target ? 22 : undefined,
      borderWidth: node.is_target || node.is_entry_point ? 3 : 1,
      color: node.is_target
        ? { background: TARGET_STYLE.background, border: TARGET_STYLE.border }
        : { background: zone.background, border: zone.border },
    }
  })
}

/** Visual state for one edge given the paths that are still live. */
function edgeStyle(edge, pathIndex, weakened) {
  const key = edgeKey(edge)
  const likelihood = pathIndex.get(key)
  const onAttackPath = likelihood !== undefined
  // A weakened edge still exists — the attacker just has a worse option
  // through it — so it stays drawn, dashed and thin rather than deleted.
  const isWeakened = weakened.has(key)

  return {
    dashes: isWeakened,
    color: {
      color: onAttackPath ? ATTACK_EDGE_COLOR : IDLE_EDGE_COLOR,
      opacity: onAttackPath ? (isWeakened ? 0.5 : 0.95) : 0.3,
    },
    // Thickness tracks the best path through this edge, so the likeliest
    // route is the boldest line on the canvas.
    width: onAttackPath ? 1 + likelihood * 18 : 0.5,
  }
}

export default function AttackGraph({
  nodes,
  edges,
  paths,
  removedEdges,
  weakenedEdges = new Set(),
}) {
  const containerRef = useRef(null)
  const edgesRef = useRef(null)
  const networkRef = useRef(null)
  const fadedRef = useRef(new Set())
  const frameRef = useRef(null)

  // Build the network once per topology. Applying a recommendation must not
  // tear the canvas down and re-lay it out — the whole point is that the
  // viewer watches the same graph change.
  useEffect(() => {
    if (!containerRef.current) return

    const index = buildPathEdgeIndex(paths)
    const edgeItems = edges.map((edge) => ({
      id: edgeKey(edge),
      from: edge.from,
      to: edge.to,
      title: `${edge.exploit} (edge likelihood ${edge.likelihood})`,
      ...edgeStyle(edge, index, weakenedEdges),
    }))

    edgesRef.current = new DataSet(edgeItems)
    fadedRef.current = new Set()

    networkRef.current = new Network(
      containerRef.current,
      { nodes: new DataSet(toVisNodes(nodes)), edges: edgesRef.current },
      OPTIONS,
    )

    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
      networkRef.current?.destroy()
      networkRef.current = null
    }
    // `paths` is intentionally excluded: path changes are a restyle, handled
    // by the effect below, not a reason to rebuild the graph.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, edges])

  // Restyle in place whenever an action is applied: fade out the edges it
  // removes, and recolor whatever is no longer on a live attack path.
  useEffect(() => {
    const dataset = edgesRef.current
    if (!dataset) return

    const index = buildPathEdgeIndex(paths)

    const survivors = edges
      .filter((edge) => !removedEdges.has(edgeKey(edge)))
      .map((edge) => ({ id: edgeKey(edge), ...edgeStyle(edge, index, weakenedEdges) }))
    if (survivors.length) dataset.update(survivors)

    const fading = edges
      .map(edgeKey)
      .filter((key) => removedEdges.has(key) && !fadedRef.current.has(key))
    if (!fading.length) return

    for (const key of fading) fadedRef.current.add(key)

    const started = performance.now()
    const startWidths = new Map(
      fading.map((key) => [key, dataset.get(key)?.width ?? 1]),
    )

    const step = (now) => {
      const t = Math.min(1, (now - started) / FADE_MS)
      dataset.update(
        fading.map((key) => ({
          id: key,
          color: { color: ATTACK_EDGE_COLOR, opacity: 0.95 * (1 - t) },
          width: Math.max(0.1, (startWidths.get(key) ?? 1) * (1 - t)),
        })),
      )

      if (t < 1) {
        frameRef.current = requestAnimationFrame(step)
      } else {
        dataset.remove(fading)
      }
    }
    frameRef.current = requestAnimationFrame(step)
  }, [paths, edges, removedEdges, weakenedEdges])

  return (
    <div
      ref={containerRef}
      className="h-[640px] w-full rounded border border-gray-300 bg-white"
    />
  )
}
