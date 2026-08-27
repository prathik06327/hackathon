import {
  Coins,
  Crosshair,
  GitBranch,
  Info,
  Route,
  ShieldAlert,
  TriangleAlert,
} from 'lucide-react'

import { PageHeader } from '@/components/common/PageHeader'
import { SectionHeader } from '@/components/common/ui'
import { MODEL } from '@/data/model'
import { SCORING_WEIGHTS } from '@/lib/scoring'

const PIPELINE = [
  { title: 'Network model', body: 'Asset inventory, zones and permitted flows are mapped to Purdue levels 0–5.' },
  { title: 'Vulnerability findings', body: `${MODEL.totalFindings} scanner and inventory findings are attached to their assets.` },
  { title: 'Attack graph construction', body: `Assets and findings become ${MODEL.attackerStates} attacker states joined by ${MODEL.transitions} typed transitions.` },
  { title: 'Attacker reachability', body: 'Forward search from each entry point marks which states an attacker can actually occupy.' },
  { title: 'Critical asset identification', body: 'Safety-critical assets are tagged by process consequence, not by asset value.' },
  { title: 'Attack path enumeration', body: `Routes from entry point to critical asset are enumerated — ${MODEL.baselinePaths} with all entry points in scope.` },
  { title: 'Candidate hardening actions', body: `Each removable transition or entry point yields a candidate control — ${MODEL.candidateActions} in this model.` },
  { title: 'Path-cut scoring', body: 'Each candidate is scored by the paths it truncates, the exposure it removes and the critical assets it de-risks.' },
  { title: 'Budget-constrained selection', body: 'Candidates are taken in efficiency order while they fit the operational budget.' },
  { title: 'Remediation work order', body: 'The surviving set is published as a ranked, costed work order.' },
]

const FACTORS = [
  { icon: TriangleAlert, title: 'Severity', question: 'How bad is the vulnerability?', body: 'CVSS and exploitability describe the flaw in isolation.', tone: 'text-crit' },
  { icon: Route, title: 'Reachability', question: 'Can the attacker actually get there?', body: 'A severe flaw on an unreachable asset cannot be the first move.', tone: 'text-warn' },
  { icon: GitBranch, title: 'Path impact', question: 'How many dangerous routes depend on it?', body: 'Shared transitions carry disproportionate attacker traffic.', tone: 'text-accent' },
  { icon: Crosshair, title: 'Criticality', question: 'What happens if the attacker arrives?', body: 'Water quality and pressure consequences outrank data loss.', tone: 'text-violet' },
  { icon: Coins, title: 'Cost', question: 'How much operational effort is required?', body: 'Windows, downtime and vendor contracts are finite.', tone: 'text-safe' },
]

export function Methodology() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Methodology"
        subtitle="How MunicipalShield turns an inventory of findings into a small, ordered set of hardening actions."
        status="Illustrative scoring model"
        meta="Demonstration data — see the note on the scoring formula below"
      />

      <section className="panel p-5">
        <SectionHeader
          eyebrow="Pipeline"
          title="From network model to work order"
          subtitle="Ten stages. Everything after stage four depends on reachability, which is why the entry-point selection changes every downstream number in this application."
        />
        <ol className="grid gap-3 md:grid-cols-2">
          {PIPELINE.map((step, i) => (
            <li
              key={step.title}
              className="flex gap-4 rounded-xl border border-line bg-surface-2/40 p-4"
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-accent/30 bg-accent/10 text-xs font-semibold tabular text-accent">
                {i + 1}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{step.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="panel p-5">
        <SectionHeader
          eyebrow="Why not CVSS alone?"
          title="Five questions, not one"
          subtitle="CVSS answers the first question well and says nothing about the other four. A municipal utility with one maintenance window a month needs all five."
        />
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {FACTORS.map((factor) => {
            const Icon = factor.icon
            return (
              <li key={factor.title} className="rounded-xl border border-line bg-surface-2/40 p-5">
                <Icon size={18} className={factor.tone} aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-ink">{factor.title}</p>
                <p className="mt-1.5 text-sm text-ink-muted">“{factor.question}”</p>
                <p className="mt-2 text-xs leading-relaxed text-ink-dim">{factor.body}</p>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="panel p-5">
        <SectionHeader eyebrow="Scoring" title="How a candidate action is ranked" />

        <div className="rounded-xl border border-accent/25 bg-accent/[0.05] p-6">
          <p className="text-center font-mono text-sm leading-loose text-ink">
            impact = 100 × ({SCORING_WEIGHTS.paths}·pathCutFraction +{' '}
            {SCORING_WEIGHTS.exposure}·exposureCutFraction +{' '}
            {SCORING_WEIGHTS.critical}·criticalDeriskedFraction)
          </p>
          <p className="mt-3 text-center font-mono text-sm text-accent">
            efficiency = impact ÷ (10 × costUnits)
          </p>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { term: 'pathCutFraction', body: `Attack paths this action truncates, over the ${MODEL.baselinePaths} enumerated at baseline.` },
            { term: 'exposureCutFraction', body: 'Share of the weighted attack-path exposure the action removes.' },
            { term: 'criticalDeriskedFraction', body: `Safety-critical assets the action removes from the reachable set, over ${MODEL.totalCritical}.` },
          ].map((item) => (
            <div key={item.term} className="rounded-xl border border-line bg-surface-2/40 p-4">
              <p className="font-mono text-xs text-accent">{item.term}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{item.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-xl border border-warn/25 bg-warn/[0.05] p-4">
          <Info size={16} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
          <div>
            <p className="eyebrow text-warn">Illustrative scoring model</p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              The weights above are a product decision for this demonstration, not a published or
              peer-reviewed algorithm, and the underlying figures are simulated. The purpose is to
              show the shape of the trade-off — path-cut value against operational cost — rather
              than to assert a specific numerical result for a real network. Combined figures for a
              multi-action work order also apply an overlap allowance, because attack paths share
              transitions and their effects are not additive.
            </p>
          </div>
        </div>
      </section>

      <section className="panel p-5">
        <SectionHeader
          eyebrow="Selection"
          title="Budget-constrained greedy selection"
          subtitle="Candidates are sorted by efficiency and taken while they fit the remaining budget."
        />
        <div className="flex items-start gap-3 rounded-xl border border-line bg-surface-2/40 p-4">
          <ShieldAlert size={16} className="mt-0.5 shrink-0 text-ink-dim" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-ink-muted">
            A greedy selection is not guaranteed optimal — a knapsack solver could occasionally find
            a better-value set for the same budget. It is used here because it is transparent: an
            operator can see exactly why each action was included, and moving the budget slider
            produces a predictable change in the work order rather than an unexplained reshuffle.
          </p>
        </div>
      </section>
    </div>
  )
}
