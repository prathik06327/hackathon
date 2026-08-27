import { GRAPH_EDGES, GRAPH_NODES, PURDUE_BANDS } from '@/data/graph'
import type { GraphEdge, GraphNode } from '@/types'

export const NODE_W = 138
export const NODE_H = 46
export const BAND_H = 118
export const TOP_PAD = 26
export const LEFT_PAD = 150
export const SLOT_W = 150

export const CANVAS_W = LEFT_PAD + SLOT_W * 6 + NODE_W / 2 + 40
export const CANVAS_H = TOP_PAD + BAND_H * PURDUE_BANDS.length + 18

export interface PositionedNode extends GraphNode {
  x: number
  y: number
}

function bandIndex(level: number) {
  return PURDUE_BANDS.findIndex((b) => b.level === level)
}

export function bandTop(level: number) {
  return TOP_PAD + bandIndex(level) * BAND_H
}

export const POSITIONED_NODES: PositionedNode[] = GRAPH_NODES.map((node) => ({
  ...node,
  x: LEFT_PAD + node.slot * SLOT_W,
  y: bandTop(node.level) + BAND_H / 2 + 6,
}))

export const POSITION_BY_ID = Object.fromEntries(
  POSITIONED_NODES.map((n) => [n.id, n]),
) as Record<string, PositionedNode>

/** Cubic path from the bottom edge of `from` to the top edge of `to`. */
export function edgePath(edge: GraphEdge): string {
  const a = POSITION_BY_ID[edge.from]
  const b = POSITION_BY_ID[edge.to]
  if (!a || !b) return ''

  // Same-band transition: arc out to the side rather than through other nodes.
  if (a.level === b.level) {
    const dir = b.x > a.x ? 1 : -1
    const x1 = a.x + dir * (NODE_W / 2)
    const x2 = b.x - dir * (NODE_W / 2)
    const lift = 30
    return `M ${x1} ${a.y} C ${x1 + dir * 34} ${a.y - lift}, ${x2 - dir * 34} ${b.y - lift}, ${x2} ${b.y}`
  }

  const y1 = a.y + NODE_H / 2
  const y2 = b.y - NODE_H / 2
  const mid = (y1 + y2) / 2
  return `M ${a.x} ${y1} C ${a.x} ${mid}, ${b.x} ${mid}, ${b.x} ${y2}`
}

export const EDGE_PATHS = Object.fromEntries(
  GRAPH_EDGES.map((edge) => [edge.id, edgePath(edge)]),
) as Record<string, string>

/** Node ids directly connected to `nodeId` in either direction. */
export function neighboursOf(nodeId: string) {
  const nodes = new Set<string>([nodeId])
  const edges = new Set<string>()
  for (const edge of GRAPH_EDGES) {
    if (edge.from === nodeId || edge.to === nodeId) {
      edges.add(edge.id)
      nodes.add(edge.from)
      nodes.add(edge.to)
    }
  }
  return { nodes, edges }
}
