import { ArrowRight, Crosshair, Route, ShieldCheck, TriangleAlert, Zap } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/common/ui'
import { AttackGraphSection } from '@/components/graph/AttackGraphSection'
import { InlineStatRow } from '@/components/metrics/InlineStatRow'
import { MetricCard, MetricCardGrid } from '@/components/metrics/MetricCard'
import { ExecutiveInsight } from '@/components/overview/ExecutiveInsight'
import { NarrativeStrip } from '@/components/overview/NarrativeStrip'
import { ATTACK_PATHS } from '@/data/attackPaths'
import { CHOKEPOINT_EDGE_ID, EDGE_BY_ID, NODE_BY_ID } from '@/data/graph'
import { MODEL } from '@/data/model'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useAppState } from '@/state/appState'

type ScanPhase = 'idle' | 'scanning' | 'revealed'

export function Overview() {
  const { surface, ranked, navigate, setFocusedActionId, pushToast } = useAppState()
  const reduced = usePrefersReducedMotion()
  const [phase, setPhase] = useState<ScanPhase>('idle')
  const timerRef = useRef<number | undefined>(undefined)

  const chokepoint = EDGE_BY_ID[CHOKEPOINT_EDGE_ID]
  const topAction = ranked[0]

  const convergingEdges = useMemo(() => {
    const ids = new Set<string>([CHOKEPOINT_EDGE_ID])
    for (const path of ATTACK_PATHS) {
      if (path.transitions.includes(CHOKEPOINT_EDGE_ID)) {
        for (const id of path.transitions) ids.add(id)
      }
    }
    return ids
  }, [])

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  const runScan = useCallback(() => {
    if (phase === 'scanning') return
    setPhase('scanning')
    timerRef.current = window.setTimeout(
      () => {
        setPhase('revealed')
        setFocusedActionId(topAction.id)
        pushToast({
          tone: 'warn',
          title: 'Chokepoint detected',
          body: `${chokepoint.pathCount} reachable paths depend on the contractor laptop → engineering VLAN boundary.`,
        })
      },
      reduced ? 200 : 1800,
    )
  }, [phase, reduced, setFocusedActionId, pushToast, chokepoint.pathCount, topAction.id])

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Municipal ICS Attack Path Prioritisation"
        subtitle="Turn hundreds of vulnerabilities into a small, high-impact hardening work order."
        status="Analysis complete"
        meta={`Last analysis: ${MODEL.lastAnalysis} · ${MODEL.utility}`}
      />

      <ExecutiveInsight />

      <NarrativeStrip />

      <MetricCardGrid>
        <MetricCard
          icon={TriangleAlert}
          tone="warn"
          value={MODEL.totalFindings}
          label="Vulnerability Findings"
          caption={`Across ${MODEL.totalAssets} municipal assets`}
          onClick={() => navigate('vulnerabilities')}
        />
        <MetricCard
          icon={Route}
          tone="accent"
          value={surface.paths}
          label="Attacker Paths"
          caption="Reachable from selected entry points"
          onClick={() => navigate('paths')}
        />
        <MetricCard
          icon={Crosshair}
          tone="crit"
          value={surface.criticalReachable}
          display={`${surface.criticalReachable} / ${MODEL.totalCritical}`}
          label="Critical Assets Reachable"
          caption={
            surface.criticalReachable > 0
              ? 'Physical control exposure detected'
              : 'No physical control exposure in scope'
          }
          onClick={() => navigate('assets')}
        />
        <MetricCard
          icon={ShieldCheck}
          tone="safe"
          value={ranked.length}
          label="Candidate Hardening Actions"
          caption="Ranked by path-cut efficiency"
          onClick={() => navigate('hardening')}
        />
      </MetricCardGrid>

      <InlineStatRow />

      <AttackGraphSection
        height="h-[520px]"
        scanning={phase === 'scanning'}
        highlightEdgeIds={
          phase === 'scanning'
            ? convergingEdges
            : phase === 'revealed'
              ? new Set([CHOKEPOINT_EDGE_ID])
              : undefined
        }
        actions={
          <Button variant="primary" onClick={runScan} disabled={phase === 'scanning'}>
            <Zap size={15} aria-hidden="true" />
            {phase === 'scanning' ? 'Scanning…' : 'Find the Highest-Impact Fix'}
          </Button>
        }
      />

      {phase !== 'idle' && (
        <section
          aria-live="polite"
          className="overflow-hidden rounded-2xl border border-warn/30 bg-warn/[0.05] p-6"
        >
          {phase === 'scanning' ? (
            <div className="flex items-center gap-3">
              <Crosshair size={17} className="shrink-0 animate-spin text-warn" aria-hidden="true" />
              <div>
                <p className="eyebrow text-warn">Scanning shared transitions</p>
                <p className="mt-1 text-sm text-ink-muted">
                  Ranking every transition by how many reachable paths depend on it…
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-center">
              <div>
                <p className="eyebrow flex items-center gap-2 text-warn">
                  <TriangleAlert size={13} aria-hidden="true" />
                  Chokepoint detected
                </p>
                <h3 className="mt-2.5 text-xl font-semibold tracking-tight text-ink">
                  {NODE_BY_ID[chokepoint.from].label} → {NODE_BY_ID[chokepoint.to].label}
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
                  {chokepoint.pathCount} reachable paths depend on this boundary — more than any
                  other transition in the model. {chokepoint.label}.
                </p>
                <p className="eyebrow mt-4 text-ink-dim">Recommended action</p>
                <p className="mt-1 text-sm font-semibold text-ink">{topAction.title}</p>
                <Button
                  variant="primary"
                  className="mt-4"
                  onClick={() => navigate('hardening', { focusAction: topAction.id })}
                >
                  Open recommended action #{topAction.rank}
                  <ArrowRight size={15} aria-hidden="true" />
                </Button>
              </div>

              <dl className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Paths cut', value: String(topAction.pathsCut), tone: 'text-crit' },
                  { label: 'Exposure reduction', value: `${topAction.exposureCutPct}%`, tone: 'text-accent' },
                  { label: 'Effort', value: topAction.effort, tone: 'text-safe' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-line bg-surface px-3 py-4 text-center"
                  >
                    <dd className={`text-xl font-semibold tabular ${stat.tone}`}>{stat.value}</dd>
                    <dt className="mt-1.5 text-[0.625rem] uppercase tracking-wider text-ink-dim">
                      {stat.label}
                    </dt>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
