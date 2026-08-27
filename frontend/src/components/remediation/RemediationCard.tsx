import { ArrowDown, Ban, Info, X } from 'lucide-react'

import { Badge, Button, StatusBadge } from '@/components/common/ui'
import { ATTACK_PATHS } from '@/data/attackPaths'
import { ASSET_BY_ID } from '@/data/assets'
import { ENTRY_POINT_BY_ID } from '@/data/entryPoints'
import { NODE_BY_ID } from '@/data/graph'
import { cn } from '@/lib/cn'
import { EFFORT_CLASS } from '@/lib/format'
import type { ScoredAction } from '@/types'

/** Picks a representative enumerated path that this action severs. */
function findCutPath(action: ScoredAction) {
  for (const edgeId of action.cutsEdges) {
    const path = ATTACK_PATHS.find((p) => p.transitions.includes(edgeId))
    if (path) return { path, edgeId }
  }
  return null
}

function Chain({
  labels,
  cutIndex,
}: {
  labels: string[]
  cutIndex: number | null
}) {
  return (
    <ol className="flex flex-col gap-0">
      {labels.map((label, i) => {
        const severed = cutIndex !== null && i > cutIndex
        return (
          <li key={`${label}-${i}`}>
            {i > 0 && (
              <div className="flex h-5 items-center pl-3.5">
                {cutIndex !== null && i === cutIndex + 1 ? (
                  <X size={13} className="text-crit" aria-label="transition removed" />
                ) : (
                  <ArrowDown
                    size={12}
                    aria-hidden="true"
                    className={severed ? 'text-line-strong' : 'text-ink-dim'}
                  />
                )}
              </div>
            )}
            <div
              className={cn(
                'rounded-md border px-2.5 py-1.5 text-xs transition-all duration-500',
                severed
                  ? 'border-line/60 bg-transparent text-ink-dim opacity-40 line-through'
                  : 'border-line bg-surface-2/60 text-ink',
              )}
            >
              {label}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function BeforeAfter({ action }: { action: ScoredAction }) {
  const cut = findCutPath(action)

  if (!cut) {
    return (
      <div className="rounded-xl border border-line bg-surface-2/40 p-4">
        <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
          <Info size={13} className="mt-0.5 shrink-0 text-ink-dim" aria-hidden="true" />
          This control constrains attacker behaviour rather than removing a specific transition, so
          it has no single before/after cut to illustrate.
        </p>
      </div>
    )
  }

  const labels = cut.path.hops.map((hop) => hop.label)
  const cutIndex = cut.path.transitions.indexOf(cut.edgeId)

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <p className="eyebrow mb-2.5 text-ink-dim">Before</p>
        <Chain labels={labels} cutIndex={null} />
      </div>
      <div>
        <p className="eyebrow mb-2.5 text-safe">After hardening</p>
        <Chain labels={labels} cutIndex={cutIndex} />
      </div>
    </div>
  )
}

function StatRow({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-2 last:border-0">
      <span className="text-xs text-ink-dim">{label}</span>
      <span className={cn('text-sm font-semibold tabular text-ink', tone)}>{value}</span>
    </div>
  )
}

export function RemediationCard({
  action,
  inWorkOrder,
  focused,
  expanded,
  onToggle,
}: {
  action: ScoredAction
  inWorkOrder: boolean
  focused: boolean
  expanded: boolean
  onToggle: () => void
}) {
  const contentId = `remediation-detail-${action.id}`

  return (
    <article
      id={`action-${action.id}`}
      className={cn(
        'scroll-mt-24 rounded-xl border bg-surface transition-all duration-300',
        focused
          ? 'border-accent shadow-xl shadow-accent/10 ring-1 ring-accent/40'
          : inWorkOrder
            ? 'border-line-strong'
            : 'border-line opacity-90',
      )}
    >
      <div className="p-5">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow text-accent">
              {inWorkOrder ? `Recommended action #${action.rank}` : `Candidate #${action.rank}`}
            </p>
            <h3 className="mt-1.5 text-base font-semibold leading-snug tracking-tight text-ink">
              {action.title}
            </h3>
          </div>
          {inWorkOrder ? (
            <StatusBadge tone="safe">In work order</StatusBadge>
          ) : (
            <StatusBadge tone="neutral">
              <Ban size={11} aria-hidden="true" />
              Over budget
            </StatusBadge>
          )}
        </div>

        <p className="text-sm leading-relaxed text-ink-muted">{action.description}</p>

        <ul className="mt-4 flex flex-wrap gap-2">
          <li>
            <Badge className={EFFORT_CLASS[action.effort]}>{action.effort} effort</Badge>
          </li>
          <li>
            <Badge>{action.category}</Badge>
          </li>
          <li>
            <Badge className="border-accent/40 bg-accent/10 text-accent">
              Efficiency {action.efficiency.toFixed(2)}
            </Badge>
          </li>
        </ul>

        <dl className="mt-4">
          <StatRow label="Attack paths eliminated" value={String(action.pathsCut)} tone="text-crit" />
          <StatRow label="Weighted exposure cut" value={`${action.exposureCutPct}%`} tone="text-accent" />
          <StatRow
            label="Critical assets de-risked"
            value={String(action.criticalDerisked.length)}
            tone="text-safe"
          />
          <StatRow label="Entry points cut off" value={String(action.entryPointsCut.length)} />
          <StatRow label="Cost units" value={String(action.cost)} />
        </dl>

        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={contentId}
          className="mt-4 rounded text-xs font-semibold text-accent transition hover:text-accent/80"
        >
          {expanded ? 'Hide rationale and simulation' : 'Show rationale and simulation'}
        </button>
      </div>

      {expanded && (
        <div id={contentId} className="border-t border-line px-5 py-5">
          <div className="rounded-xl border border-line bg-surface-2/50 p-4">
            <p className="eyebrow mb-2 text-ink-dim">Why this ranks #{action.rank}</p>
            <p className="text-sm leading-relaxed text-ink-muted">{action.rationale}</p>
          </div>

          <div className="mt-4">
            <p className="eyebrow mb-3 text-ink-dim">Path-cut simulation</p>
            <BeforeAfter action={action} />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="eyebrow mb-1.5 text-ink-dim">Affected boundary</p>
              <ul className="flex flex-wrap gap-1.5">
                {action.boundaries.map((b) => (
                  <li key={b}>
                    <Badge>{b}</Badge>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="eyebrow mb-1.5 text-ink-dim">Assets de-risked</p>
              <ul className="flex flex-wrap gap-1.5">
                {action.criticalDerisked.length === 0 ? (
                  <li className="text-xs text-ink-dim">No safety-critical asset leaves the reachable set.</li>
                ) : (
                  action.criticalDerisked.map((id) => (
                    <li key={id}>
                      <Badge className="border-safe/40 bg-safe/10 text-safe">
                        {ASSET_BY_ID[id]?.name ?? NODE_BY_ID[id]?.label ?? id}
                      </Badge>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>

          {action.entryPointsCut.length > 0 && (
            <p className="mt-4 text-xs text-ink-muted">
              Removes attacker entry {action.entryPointsCut.length === 1 ? 'point' : 'points'}:{' '}
              <span className="text-ink">
                {action.entryPointsCut.map((id) => ENTRY_POINT_BY_ID[id]?.label ?? id).join(', ')}
              </span>
            </p>
          )}

          <p className="mt-4 border-t border-line pt-3 text-xs tabular text-ink-dim">
            {action.effort} operational effort · {action.cost} cost units · downtime:{' '}
            {action.downtime}
          </p>
        </div>
      )}
    </article>
  )
}

export function RemediationCompactRow({
  action,
  onOpen,
}: {
  action: ScoredAction
  onOpen: () => void
}) {
  return (
    <li className="flex items-center gap-3 border-b border-line py-3 last:border-0">
      <span className="w-6 shrink-0 tabular text-xs text-ink-dim">#{action.rank}</span>
      <span className="min-w-0 flex-1 truncate text-sm text-ink">{action.title}</span>
      <span className="shrink-0 tabular text-xs text-crit">{action.pathsCut} paths</span>
      <span className="shrink-0 tabular text-xs text-ink-dim">{action.cost}u</span>
      <Button size="sm" variant="ghost" onClick={onOpen}>
        Open
      </Button>
    </li>
  )
}
