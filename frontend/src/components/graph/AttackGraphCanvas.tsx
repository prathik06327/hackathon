import { Maximize2, Minus, Plus } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'

import { EDGE_KIND_META, GRAPH_EDGES, PURDUE_BANDS } from '@/data/graph'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { cn } from '@/lib/cn'
import type { AttackSurface } from '@/lib/scoring'
import type { EdgeKind, GraphEdge } from '@/types'

import {
  BAND_H,
  CANVAS_H,
  CANVAS_W,
  EDGE_PATHS,
  NODE_H,
  NODE_W,
  POSITIONED_NODES,
  POSITION_BY_ID,
  bandTop,
  neighboursOf,
  type PositionedNode,
} from './layout'

const GLYPH: Record<string, string> = {
  entry: '◎',
  server: '▦',
  workstation: '▣',
  hmi: '▤',
  plc: '◇',
  rtu: '◈',
  physical: '◉',
  network: '⬡',
}

/** Edges dense enough to be worth animating; keeps the particle count in single digits. */
const PARTICLE_THRESHOLD = 26

/** Tooltip footprint, used to keep it inside the canvas bounds. */
const TOOLTIP_W = 240
const TOOLTIP_H = 168

interface CanvasProps {
  surface: AttackSurface
  hiddenKinds: Set<EdgeKind>
  onSelectNode: (id: string) => void
  onSelectEdge: (id: string) => void
  highlightEdgeIds?: Set<string>
  scanning?: boolean
  className?: string
}

interface HoverState {
  kind: 'node' | 'edge'
  id: string
  x: number
  y: number
}

export function AttackGraphCanvas({
  surface,
  hiddenKinds,
  onSelectNode,
  onSelectEdge,
  highlightEdgeIds,
  scanning = false,
  className,
}: CanvasProps) {
  const reduced = usePrefersReducedMotion()
  const containerRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ x: 0, y: 0, k: 1 })
  const [hover, setHover] = useState<HoverState | null>(null)
  const dragRef = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null)

  const focus = useMemo(() => {
    if (!hover || hover.kind !== 'node') return null
    return neighboursOf(hover.id)
  }, [hover])

  const visibleEdges = useMemo(
    () => GRAPH_EDGES.filter((edge) => !hiddenKinds.has(edge.kind)),
    [hiddenKinds],
  )

  const edgeState = useCallback(
    (edge: GraphEdge) => {
      const active = surface.activeEdgeIds.has(edge.id)
      const highlighted = highlightEdgeIds?.has(edge.id) ?? false
      const focused = focus ? focus.edges.has(edge.id) : null
      const dimmed = (focus !== null && !focused) || (!active && !highlighted)
      return { active, highlighted, dimmed }
    },
    [surface.activeEdgeIds, highlightEdgeIds, focus],
  )

  const nodeDimmed = useCallback(
    (node: PositionedNode) => {
      if (focus) return !focus.nodes.has(node.id)
      return !surface.reachableNodeIds.has(node.id)
    },
    [focus, surface.reachableNodeIds],
  )

  /**
   * Pointer position in container space, pre-clamped so the tooltip stays inside
   * the canvas. Measured here rather than at render time so no ref is read during render.
   */
  const toCanvas = (event: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return {
      x: Math.max(8, Math.min(event.clientX - rect.left + 14, rect.width - TOOLTIP_W - 8)),
      y: Math.max(8, Math.min(event.clientY - rect.top + 14, rect.height - TOOLTIP_H - 8)),
    }
  }

  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if ((event.target as Element).closest('[data-interactive]')) return
    dragRef.current = { px: event.clientX, py: event.clientY, ox: view.x, oy: view.y }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current
    if (!drag) return
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const scale = CANVAS_W / rect.width
    setView((v) => ({
      ...v,
      x: drag.ox + (event.clientX - drag.px) * scale,
      y: drag.oy + (event.clientY - drag.py) * scale,
    }))
  }

  const endDrag = (event: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const zoom = (factor: number) =>
    setView((v) => {
      const k = Math.min(2.4, Math.max(0.65, v.k * factor))
      const cx = CANVAS_W / 2
      const cy = CANVAS_H / 2
      return {
        k,
        x: cx - ((cx - v.x) / v.k) * k,
        y: cy - ((cy - v.y) / v.k) * k,
      }
    })

  const reset = () => setView({ x: 0, y: 0, k: 1 })

  const hoveredEdge = hover?.kind === 'edge' ? GRAPH_EDGES.find((e) => e.id === hover.id) : null
  const hoveredNode = hover?.kind === 'node' ? POSITION_BY_ID[hover.id] : null

  return (
    <div
      ref={containerRef}
      className={cn('relative overflow-hidden rounded-xl border border-line bg-void/40', className)}
    >
      <svg
        role="img"
        aria-label="Purdue-layered attacker reachability graph. Use the asset list on the Critical Assets page for a non-visual equivalent."
        viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
        preserveAspectRatio="xMidYMid meet"
        className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          {Object.entries(EDGE_KIND_META).map(([kind, meta]) => (
            <marker
              key={kind}
              id={`arrow-${kind}`}
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 8 4 L 0 8 z" fill={meta.color} />
            </marker>
          ))}
          <linearGradient id="scan-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
            <stop offset="50%" stopColor="#22d3ee" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
          </linearGradient>
        </defs>

        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {/* Purdue bands */}
          {PURDUE_BANDS.map((band, i) => (
            <g key={band.level}>
              <rect
                x={0}
                y={bandTop(band.level)}
                width={CANVAS_W}
                height={BAND_H}
                fill={i % 2 === 0 ? 'rgba(16,23,37,0.42)' : 'rgba(11,16,25,0.42)'}
              />
              <line
                x1={0}
                x2={CANVAS_W}
                y1={bandTop(band.level)}
                y2={bandTop(band.level)}
                stroke="#1a2434"
                strokeWidth={1}
              />
              <text
                x={14}
                y={bandTop(band.level) + 17}
                fill="#5e6c83"
                fontSize={9.5}
                letterSpacing="1.6"
                fontWeight={600}
              >
                {band.label}
              </text>
              <text x={14} y={bandTop(band.level) + 30} fill="#3d4a5e" fontSize={8.5}>
                {band.caption}
              </text>
            </g>
          ))}

          {/* Edges */}
          {visibleEdges.map((edge) => {
            const { active, highlighted, dimmed } = edgeState(edge)
            const meta = EDGE_KIND_META[edge.kind]
            const path = EDGE_PATHS[edge.id]
            if (!path) return null

            return (
              <g key={edge.id}>
                <path
                  id={`path-${edge.id}`}
                  d={path}
                  fill="none"
                  stroke={meta.color}
                  strokeWidth={highlighted ? 3 : active ? 1.6 : 1}
                  strokeOpacity={highlighted ? 1 : dimmed ? 0.14 : 0.62}
                  strokeDasharray={edge.kind === 'inactive' ? '3 5' : undefined}
                  markerEnd={dimmed ? undefined : `url(#arrow-${edge.kind})`}
                  className={cn(
                    'transition-[stroke-width,stroke-opacity] duration-300',
                    highlighted && !reduced && 'anim-dash',
                  )}
                  style={highlighted ? { strokeDasharray: '8 6' } : undefined}
                />
                {/* Wide invisible hit area */}
                <path
                  data-interactive="edge"
                  d={path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  className="cursor-pointer"
                  onMouseEnter={(event) =>
                    setHover({ kind: 'edge', id: edge.id, ...toCanvas(event) })
                  }
                  onMouseMove={(event) =>
                    setHover({ kind: 'edge', id: edge.id, ...toCanvas(event) })
                  }
                  onMouseLeave={() => setHover(null)}
                  onClick={() => onSelectEdge(edge.id)}
                />
                {!reduced && active && !dimmed && edge.pathCount >= PARTICLE_THRESHOLD && (
                  <circle r={2.6} fill={meta.color} opacity={0.95}>
                    <animateMotion dur="2.6s" repeatCount="indefinite" rotate="auto">
                      <mpath href={`#path-${edge.id}`} />
                    </animateMotion>
                  </circle>
                )}
              </g>
            )
          })}

          {/* Nodes */}
          {POSITIONED_NODES.map((node) => {
            const dimmed = nodeDimmed(node)
            const reachable = surface.reachableNodeIds.has(node.id)
            const isCritical = node.critical === true

            return (
              <g
                key={node.id}
                data-interactive="node"
                transform={`translate(${node.x} ${node.y})`}
                className="cursor-pointer"
                tabIndex={0}
                role="button"
                aria-label={`${node.label}, Purdue level ${node.level}${isCritical ? ', safety-critical' : ''}, ${reachable ? 'attacker reachable' : 'not reachable'}`}
                onMouseEnter={(event) => setHover({ kind: 'node', id: node.id, ...toCanvas(event) })}
                onMouseMove={(event) => setHover({ kind: 'node', id: node.id, ...toCanvas(event) })}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover({ kind: 'node', id: node.id, x: node.x, y: node.y })}
                onBlur={() => setHover(null)}
                onClick={() => onSelectNode(node.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSelectNode(node.id)
                  }
                }}
              >
                {isCritical && reachable && !reduced && (
                  <rect
                    x={-NODE_W / 2 - 3}
                    y={-NODE_H / 2 - 3}
                    width={NODE_W + 6}
                    height={NODE_H + 6}
                    rx={11}
                    fill="none"
                    stroke="#f43f5e"
                    strokeWidth={1.2}
                    className="anim-breathe"
                  />
                )}
                <rect
                  x={-NODE_W / 2}
                  y={-NODE_H / 2}
                  width={NODE_W}
                  height={NODE_H}
                  rx={9}
                  fill={isCritical && reachable ? 'rgba(244,63,94,0.09)' : 'rgba(16,23,37,0.96)'}
                  stroke={
                    isCritical && reachable
                      ? '#f43f5e'
                      : node.kind === 'entry' && reachable
                        ? '#22d3ee'
                        : '#243145'
                  }
                  strokeWidth={1.2}
                  opacity={dimmed ? 0.28 : 1}
                  className="transition-opacity duration-300"
                />
                <text
                  x={-NODE_W / 2 + 14}
                  y={4}
                  fontSize={15}
                  fill={
                    isCritical && reachable
                      ? '#f43f5e'
                      : node.kind === 'entry' && reachable
                        ? '#22d3ee'
                        : '#5e6c83'
                  }
                  opacity={dimmed ? 0.35 : 1}
                >
                  {GLYPH[node.kind] ?? '◻'}
                </text>
                <text
                  x={-NODE_W / 2 + 33}
                  y={node.note ? -1 : 4}
                  fontSize={11}
                  fontWeight={600}
                  fill={dimmed ? '#5e6c83' : '#e8eef8'}
                  opacity={dimmed ? 0.55 : 1}
                >
                  {node.label}
                </text>
                {node.note && (
                  <text
                    x={-NODE_W / 2 + 33}
                    y={11}
                    fontSize={8}
                    fill="#5e6c83"
                    opacity={dimmed ? 0.5 : 1}
                  >
                    {node.note.length > 26 ? `${node.note.slice(0, 25)}…` : node.note}
                  </text>
                )}
              </g>
            )
          })}

          {/* Chokepoint scan sweep */}
          {scanning && !reduced && (
            <rect
              x={0}
              y={0}
              width={CANVAS_W}
              height={CANVAS_H}
              fill="url(#scan-gradient)"
              className="anim-sweep"
              style={{ transformOrigin: 'center' }}
            />
          )}
        </g>
      </svg>

      {/* Hover tooltip */}
      {hover && (hoveredNode || hoveredEdge) && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-20 w-60 rounded-lg border border-line-strong bg-surface-2/97 p-3 text-xs shadow-2xl shadow-black/70 backdrop-blur"
          style={{ left: hover.x, top: hover.y }}
        >
          {hoveredNode && (
            <>
              <p className="font-semibold text-ink">{hoveredNode.label}</p>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-ink-muted">
                <dt className="text-ink-dim">Type</dt>
                <dd className="capitalize">{hoveredNode.kind.replace('-', ' ')}</dd>
                <dt className="text-ink-dim">Purdue level</dt>
                <dd>{hoveredNode.level}</dd>
                <dt className="text-ink-dim">Criticality</dt>
                <dd className={hoveredNode.critical ? 'text-crit' : ''}>
                  {hoveredNode.critical ? 'Safety-critical' : 'Standard'}
                </dd>
                <dt className="text-ink-dim">Reachable</dt>
                <dd
                  className={
                    surface.reachableNodeIds.has(hoveredNode.id) ? 'text-crit' : 'text-safe'
                  }
                >
                  {surface.reachableNodeIds.has(hoveredNode.id) ? 'YES' : 'NO'}
                </dd>
              </dl>
              <p className="mt-2 border-t border-line pt-2 text-ink-dim">Click for full detail</p>
            </>
          )}
          {hoveredEdge && (
            <>
              <p className="eyebrow text-[0.625rem]" style={{ color: EDGE_KIND_META[hoveredEdge.kind].color }}>
                {EDGE_KIND_META[hoveredEdge.kind].label}
              </p>
              <p className="mt-1 font-semibold text-ink">
                {POSITION_BY_ID[hoveredEdge.from]?.label} → {POSITION_BY_ID[hoveredEdge.to]?.label}
              </p>
              <p className="mt-1.5 leading-relaxed text-ink-muted">{hoveredEdge.label}</p>
              <p className="mt-2 border-t border-line pt-2 tabular text-ink-dim">
                {hoveredEdge.pathCount} dependent {hoveredEdge.pathCount === 1 ? 'path' : 'paths'} ·{' '}
                {hoveredEdge.risk} risk
              </p>
            </>
          )}
        </div>
      )}

      {/* Zoom controls */}
      <div className="absolute left-3 top-3 z-10 flex flex-col gap-1">
        {[
          { icon: Plus, label: 'Zoom in', run: () => zoom(1.25) },
          { icon: Minus, label: 'Zoom out', run: () => zoom(0.8) },
          { icon: Maximize2, label: 'Reset view', run: reset },
        ].map(({ icon: Icon, label, run }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            onClick={run}
            className="rounded-md border border-line bg-surface-2/90 p-1.5 text-ink-dim backdrop-blur transition hover:border-accent/50 hover:text-accent"
          >
            <Icon size={13} aria-hidden="true" />
          </button>
        ))}
      </div>

      <GraphMinimap view={view} />
    </div>
  )
}

/* -------------------------------- Minimap -------------------------------- */

const MINI_W = 150
const MINI_SCALE = MINI_W / CANVAS_W
const MINI_H = CANVAS_H * MINI_SCALE

function GraphMinimap({ view }: { view: { x: number; y: number; k: number } }) {
  const vx = -view.x / view.k
  const vy = -view.y / view.k
  const vw = CANVAS_W / view.k
  const vh = CANVAS_H / view.k

  return (
    <div className="absolute bottom-3 right-3 z-10 rounded-lg border border-line bg-surface/90 p-1.5 backdrop-blur">
      <svg width={MINI_W} height={MINI_H} viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`} aria-hidden="true">
        <rect width={CANVAS_W} height={CANVAS_H} fill="rgba(7,10,18,0.9)" />
        {PURDUE_BANDS.map((band) => (
          <line
            key={band.level}
            x1={0}
            x2={CANVAS_W}
            y1={bandTop(band.level)}
            y2={bandTop(band.level)}
            stroke="#1a2434"
            strokeWidth={2}
          />
        ))}
        {POSITIONED_NODES.map((node) => (
          <rect
            key={node.id}
            x={node.x - NODE_W / 2}
            y={node.y - NODE_H / 2}
            width={NODE_W}
            height={NODE_H}
            rx={8}
            fill={node.critical ? '#f43f5e' : node.kind === 'entry' ? '#22d3ee' : '#33415a'}
            opacity={node.critical || node.kind === 'entry' ? 0.85 : 0.5}
          />
        ))}
        <rect
          x={vx}
          y={vy}
          width={vw}
          height={vh}
          fill="rgba(34,211,238,0.08)"
          stroke="#22d3ee"
          strokeWidth={4}
        />
      </svg>
    </div>
  )
}
