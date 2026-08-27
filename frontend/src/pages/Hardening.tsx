import { useEffect, useState } from 'react'

import { PageHeader } from '@/components/common/PageHeader'
import { SectionHeader, StatPair } from '@/components/common/ui'
import { RemediationCard } from '@/components/remediation/RemediationCard'
import { MODEL } from '@/data/model'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useAppState } from '@/state/appState'

export function Hardening() {
  const { ranked, selectedActions, combined, surface, budget, focusedActionId } = useAppState()
  const reduced = usePrefersReducedMotion()
  const [expanded, setExpanded] = useState<string | null>(ranked[0]?.id ?? null)

  useEffect(() => {
    if (!focusedActionId) return
    setExpanded(focusedActionId)
    const node = document.getElementById(`action-${focusedActionId}`)
    node?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
  }, [focusedActionId, reduced])

  const selectedIds = new Set(selectedActions.map((a) => a.id))
  const rest = ranked.filter((a) => !selectedIds.has(a.id))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Hardening Prioritisation"
        subtitle="Prioritised by attack-path reduction, weighted exposure cut, critical-asset de-risking and operational cost."
        status={`Work order: top ${selectedActions.length} of ${ranked.length} candidates`}
        meta={`Budget ${budget} cost units · ${combined.cost} allocated`}
      />

      <section className="panel p-5">
        <SectionHeader
          eyebrow={`Recommended remediation work order — top ${selectedActions.length}`}
          title="Combined effect of the selected actions"
          subtitle="Attack paths overlap, so combined figures apply an overlap allowance rather than summing each action's individual effect."
        />
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
          <StatPair label="Actions selected" value={combined.actions} hint={`${combined.cost} cost units`} />
          <StatPair
            label="Attack paths eliminated"
            value={combined.pathsCut}
            tone="crit"
            hint={`of ${surface.paths} reachable`}
          />
          <StatPair
            label="Weighted exposure cut"
            value={`${combined.exposureCutPct}%`}
            tone="accent"
            hint={`residual ${combined.residualExposure}`}
          />
          <StatPair
            label="Critical assets de-risked"
            value={`${combined.criticalDerisked.length} / ${MODEL.totalCritical}`}
            tone="safe"
          />
          <StatPair
            label="Entry points cut off"
            value={`${combined.entryPointsCut.length} / ${MODEL.totalEntryPoints}`}
            tone="safe"
          />
        </div>
      </section>

      {selectedActions.length === 0 ? (
        <div className="panel p-8 text-center">
          <p className="text-sm text-ink-muted">
            The operational budget is too small to fund any candidate action. Raise the budget
            slider in the sidebar — the cheapest candidate costs 2 cost units.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {selectedActions.map((action) => (
            <RemediationCard
              key={action.id}
              action={action}
              inWorkOrder
              focused={focusedActionId === action.id}
              expanded={expanded === action.id}
              onToggle={() => setExpanded((current) => (current === action.id ? null : action.id))}
            />
          ))}
        </div>
      )}

      {rest.length > 0 && (
        <section>
          <SectionHeader
            eyebrow="Remaining candidates"
            title={`${rest.length} actions outside the current budget`}
            subtitle="Ranked by the same efficiency metric. Raise the operational budget to pull them into the work order."
          />
          <div className="grid gap-5 xl:grid-cols-2">
            {rest.map((action) => (
              <RemediationCard
                key={action.id}
                action={action}
                inWorkOrder={false}
                focused={focusedActionId === action.id}
                expanded={expanded === action.id}
                onToggle={() =>
                  setExpanded((current) => (current === action.id ? null : action.id))
                }
              />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
