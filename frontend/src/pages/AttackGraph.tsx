import { PageHeader } from '@/components/common/PageHeader'
import { StatPair } from '@/components/common/ui'
import { AttackGraphSection } from '@/components/graph/AttackGraphSection'
import { GRAPH_EDGES, PURDUE_BANDS } from '@/data/graph'
import { MODEL } from '@/data/model'
import { useAppState } from '@/state/appState'

export function AttackGraphPage() {
  const { surface } = useAppState()

  const activeEdges = surface.activeEdgeIds.size
  const dimmed = GRAPH_EDGES.length - activeEdges

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Attack Graph"
        subtitle="The full Purdue-layered reachability model. Every transition is an attacker-usable move between assets — hover to isolate a route, click a node or edge for its contribution to the enumerated paths."
        status="Model current"
        meta={`${MODEL.totalAssets} assets · ${MODEL.attackerStates} attacker states · ${MODEL.transitions} transitions`}
      />

      <div className="grid gap-4 rounded-xl border border-line bg-surface/70 p-5 sm:grid-cols-4">
        <StatPair label="Transitions rendered" value={GRAPH_EDGES.length} hint="Reachable sub-graph" />
        <StatPair
          label="Active for this selection"
          value={activeEdges}
          tone="accent"
          hint={`${dimmed} dimmed or blocked`}
        />
        <StatPair
          label="Purdue levels modelled"
          value={PURDUE_BANDS.length}
          hint="Level 5 down to level 0"
        />
        <StatPair
          label="Safety-critical reachable"
          value={`${surface.criticalReachable} / ${MODEL.totalCritical}`}
          tone={surface.criticalReachable > 0 ? 'crit' : 'safe'}
          hint="Physical process exposure"
        />
      </div>

      <AttackGraphSection height="h-[620px]" />

      <section className="panel p-5">
        <p className="eyebrow mb-3 text-ink-dim">Reading the model</p>
        <div className="grid gap-4 text-sm leading-relaxed text-ink-muted sm:grid-cols-3">
          <p>
            <span className="font-semibold text-ink">Bands</span> follow the Purdue reference
            architecture. An attacker starting at level 5 must cross every intermediate band to
            actuate a level 0 process.
          </p>
          <p>
            <span className="font-semibold text-ink">Transitions</span> are typed. Permitted flows
            are legitimate engineering traffic — they need no vulnerability at all, which is why
            patching alone does not remove them.
          </p>
          <p>
            <span className="font-semibold text-ink">Emphasis</span> is reserved for safety-critical
            assets and active routes. Everything dimmed is out of reach for the current entry-point
            selection.
          </p>
        </div>
      </section>
    </div>
  )
}
