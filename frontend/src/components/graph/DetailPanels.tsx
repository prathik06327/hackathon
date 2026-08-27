import { ArrowRight, ShieldAlert, TriangleAlert } from 'lucide-react'

import { Drawer } from '@/components/common/Drawer'
import { Badge, Button, ProgressBar, StatusBadge } from '@/components/common/ui'
import { ASSET_BY_ID } from '@/data/assets'
import { ATTACK_PATHS } from '@/data/attackPaths'
import { EDGE_BY_ID, EDGE_KIND_META, GRAPH_EDGES, NODE_BY_ID } from '@/data/graph'
import { HARDENING_ACTIONS } from '@/data/hardeningActions'
import { CRITICALITY_CLASS, CRITICALITY_LABEL } from '@/lib/format'
import type { AttackSurface } from '@/lib/scoring'
import { useAppState } from '@/state/appState'

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 last:border-0">
      <span className="text-xs text-ink-dim">{label}</span>
      <span className="text-right text-sm font-medium tabular text-ink">{value}</span>
    </div>
  )
}

export function NodeDetailsPanel({
  nodeId,
  surface,
  onClose,
}: {
  nodeId: string | null
  surface: AttackSurface
  onClose: () => void
}) {
  const { navigate } = useAppState()
  const node = nodeId ? NODE_BY_ID[nodeId] : null
  if (!node) return null

  const asset = node.assetId ? ASSET_BY_ID[node.assetId] : ASSET_BY_ID[node.id]
  const reachable = surface.reachableNodeIds.has(node.id)
  const inbound = GRAPH_EDGES.filter((e) => e.to === node.id && e.kind !== 'inactive')
  const outbound = GRAPH_EDGES.filter((e) => e.from === node.id && e.kind !== 'inactive')
  const pathCount = asset?.attackPaths ?? inbound.reduce((sum, e) => sum + e.pathCount, 0)
  const primaryInbound = [...inbound].sort((a, b) => b.pathCount - a.pathCount)[0]

  const relatedAction = HARDENING_ACTIONS.find((action) =>
    action.cutsEdges.some((id) => inbound.some((e) => e.id === id) || outbound.some((e) => e.id === id)),
  )

  return (
    <Drawer
      open
      onClose={onClose}
      title={node.label}
      eyebrow={node.critical ? 'Safety-critical asset' : `Purdue level ${node.level}`}
    >
      <div className="flex flex-wrap gap-2">
        <Badge className={asset ? CRITICALITY_CLASS[asset.criticality] : undefined}>
          {asset ? CRITICALITY_LABEL[asset.criticality] : 'Modelled node'}
        </Badge>
        <StatusBadge tone={reachable ? 'critical' : 'safe'}>
          {reachable ? 'Attacker reachable' : 'Not reachable'}
        </StatusBadge>
        <Badge>Level {node.level}</Badge>
      </div>

      {node.note && <p className="mt-3 text-sm text-ink-muted">{node.note}</p>}

      <div className="mt-5">
        <div className="mb-1.5 flex items-baseline justify-between">
          <p className="eyebrow text-ink-dim">Reachability</p>
          <p className="tabular text-sm font-semibold text-crit">{reachable ? '100%' : '0%'}</p>
        </div>
        <ProgressBar
          value={reachable ? 100 : 0}
          tone={reachable ? 'crit' : 'safe'}
          label={`${node.label} reachability`}
        />
      </div>

      <div className="mt-5">
        <Row label="Incoming attack paths" value={pathCount} />
        <Row
          label="Shortest attacker route"
          value={asset?.shortestHops != null ? `${asset.shortestHops} hops` : '—'}
        />
        <Row label="Inbound transitions" value={inbound.length} />
        <Row label="Outbound transitions" value={outbound.length} />
        {asset && <Row label="Open findings" value={asset.findings} />}
        {asset && <Row label="Zone" value={asset.zone} />}
      </div>

      {primaryInbound && (
        <div className="mt-5 rounded-xl border border-line bg-surface-2/60 p-4">
          <p className="eyebrow mb-2 text-ink-dim">Primary exposure</p>
          <p className="text-sm text-ink">
            {NODE_BY_ID[primaryInbound.from]?.label} → {node.label}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">{primaryInbound.label}</p>
        </div>
      )}

      {asset && (
        <div className="mt-4 rounded-xl border border-accent/25 bg-accent/[0.06] p-4">
          <p className="eyebrow mb-2 flex items-center gap-1.5 text-accent">
            <ShieldAlert size={12} aria-hidden="true" />
            Recommended control
          </p>
          <p className="text-sm leading-relaxed text-ink">{asset.recommendedControl}</p>
        </div>
      )}

      {relatedAction && (
        <Button
          variant="secondary"
          className="mt-4 w-full"
          onClick={() => {
            onClose()
            navigate('hardening', { focusAction: relatedAction.id })
          }}
        >
          View the hardening action that cuts this route
          <ArrowRight size={14} aria-hidden="true" />
        </Button>
      )}
    </Drawer>
  )
}

export function EdgeDetailsPanel({
  edgeId,
  onClose,
}: {
  edgeId: string | null
  onClose: () => void
}) {
  const { navigate } = useAppState()
  const edge = edgeId ? EDGE_BY_ID[edgeId] : null
  if (!edge) return null

  const meta = EDGE_KIND_META[edge.kind]
  const dependentSample = ATTACK_PATHS.filter((p) => p.transitions.includes(edge.id))
  const action = HARDENING_ACTIONS.find((a) => a.cutsEdges.includes(edge.id))
  const isChokepoint = edge.pathCount >= 40

  return (
    <Drawer open onClose={onClose} title={`${NODE_BY_ID[edge.from]?.label} → ${NODE_BY_ID[edge.to]?.label}`} eyebrow="Transition">
      <div className="flex flex-wrap gap-2">
        <Badge className="border-line-strong" title={meta.label}>
          <span
            aria-hidden="true"
            className="h-0.5 w-4 rounded-full"
            style={{ backgroundColor: meta.color }}
          />
          {meta.label}
        </Badge>
        <StatusBadge tone={edge.risk === 'High' ? 'critical' : edge.risk === 'Medium' ? 'warn' : 'neutral'}>
          {edge.risk} risk contribution
        </StatusBadge>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-ink-muted">{edge.label}</p>

      {isChokepoint && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-warn/30 bg-warn/[0.07] p-3.5">
          <TriangleAlert size={16} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
          <div>
            <p className="eyebrow text-warn">Shared chokepoint</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              This transition appears in {edge.pathCount} attack paths. Removing it truncates every
              one of them.
            </p>
          </div>
        </div>
      )}

      <div className="mt-5">
        <Row label="Attack paths dependent on this transition" value={edge.pathCount} />
        <Row label="Enumerated sample paths" value={dependentSample.length} />
        <Row label="Source level" value={NODE_BY_ID[edge.from]?.level ?? '—'} />
        <Row label="Target level" value={NODE_BY_ID[edge.to]?.level ?? '—'} />
        <Row label="Entry points using it" value={edge.entryPoints.length} />
      </div>

      {action && (
        <>
          <div className="mt-5 rounded-xl border border-accent/25 bg-accent/[0.06] p-4">
            <p className="eyebrow mb-2 text-accent">Control that removes it</p>
            <p className="text-sm leading-relaxed text-ink">{action.title}</p>
            <p className="mt-2 tabular text-xs text-ink-muted">
              {action.pathsCut} paths cut · {action.cost} cost units · {action.effort} effort
            </p>
          </div>
          <Button
            variant="secondary"
            className="mt-4 w-full"
            onClick={() => {
              onClose()
              navigate('hardening', { focusAction: action.id })
            }}
          >
            Open in the hardening work order
            <ArrowRight size={14} aria-hidden="true" />
          </Button>
        </>
      )}
    </Drawer>
  )
}
