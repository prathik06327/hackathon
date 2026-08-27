import { useCallback, useState } from 'react'

import { SectionHeader } from '@/components/common/ui'
import { MODEL } from '@/data/model'
import { cn } from '@/lib/cn'
import { useAppState } from '@/state/appState'
import type { EdgeKind } from '@/types'

import { AttackGraphCanvas } from './AttackGraphCanvas'
import { EdgeDetailsPanel, NodeDetailsPanel } from './DetailPanels'
import { GraphLegend } from './GraphLegend'

interface Props {
  height?: string
  highlightEdgeIds?: Set<string>
  scanning?: boolean
  actions?: React.ReactNode
  className?: string
}

export function AttackGraphSection({
  height = 'h-[480px]',
  highlightEdgeIds,
  scanning,
  actions,
  className,
}: Props) {
  const { surface } = useAppState()
  const [hidden, setHidden] = useState<Set<EdgeKind>>(new Set())
  const [nodeId, setNodeId] = useState<string | null>(null)
  const [edgeId, setEdgeId] = useState<string | null>(null)

  const toggleKind = useCallback((kind: EdgeKind) => {
    setHidden((current) => {
      const next = new Set(current)
      if (next.has(kind)) next.delete(kind)
      else next.add(kind)
      return next
    })
  }, [])

  return (
    <section className={cn('panel p-5', className)} aria-label="Attack surface graph">
      <SectionHeader
        eyebrow="Attack surface — Purdue-layered attacker reachability"
        title="How an attacker moves from entry points to physical control"
        subtitle="Hover to trace a route, click any asset or transition for detail, drag to pan."
        actions={actions}
      />

      <div className="mb-3">
        <GraphLegend hidden={hidden} onToggle={toggleKind} />
      </div>

      <AttackGraphCanvas
        surface={surface}
        hiddenKinds={hidden}
        onSelectNode={setNodeId}
        onSelectEdge={setEdgeId}
        highlightEdgeIds={highlightEdgeIds}
        scanning={scanning}
        className={height}
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-dim">
          Dimmed nodes are not attacker-reachable from the currently selected entry points.
        </p>
        <p className="flex items-center gap-2 text-xs tabular text-ink-dim">
          <span className="eyebrow text-[0.625rem] text-safe">Live model</span>
          <span className="h-3 w-px bg-line-strong" aria-hidden="true" />
          {MODEL.totalAssets} assets · {MODEL.transitions} transitions · {surface.paths} reachable
          paths
        </p>
      </div>

      <NodeDetailsPanel nodeId={nodeId} surface={surface} onClose={() => setNodeId(null)} />
      <EdgeDetailsPanel edgeId={edgeId} onClose={() => setEdgeId(null)} />
    </section>
  )
}
