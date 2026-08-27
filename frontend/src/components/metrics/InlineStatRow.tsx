import { MODEL } from '@/data/model'
import { useAppState } from '@/state/appState'

function Cell({
  label,
  value,
  hint,
  tone = 'ink',
}: {
  label: string
  value: string
  hint?: string
  tone?: 'ink' | 'crit' | 'warn' | 'accent'
}) {
  const tones = {
    ink: 'text-ink',
    crit: 'text-crit',
    warn: 'text-warn',
    accent: 'text-accent',
  } as const
  return (
    <div className="min-w-0 flex-1 border-line px-5 py-4 [&:not(:last-child)]:border-b sm:[&:not(:last-child)]:border-b-0 sm:[&:not(:last-child)]:border-r">
      <p className="eyebrow text-[0.625rem] text-ink-dim">{label}</p>
      <p className={`mt-1.5 text-lg font-semibold tracking-tight tabular ${tones[tone]}`}>
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[0.6875rem] text-ink-dim">{hint}</p>}
    </div>
  )
}

export function InlineStatRow() {
  const { surface } = useAppState()

  return (
    <div className="flex flex-col rounded-xl border border-line bg-surface/70 sm:flex-row">
      <Cell
        label="Entry points reaching critical assets"
        value={`${surface.entryPointsReachingCritical} / ${MODEL.totalEntryPoints}`}
        hint={`${surface.selectedCount} in scope`}
        tone={surface.entryPointsReachingCritical > 0 ? 'crit' : 'ink'}
      />
      <Cell
        label="Shortest route to physical control"
        value={surface.shortestHops != null ? `${surface.shortestHops} hops` : 'unreachable'}
        hint={surface.shortestHops != null ? 'Contractor laptop boundary' : 'No route in scope'}
        tone={surface.shortestHops != null ? 'warn' : 'ink'}
      />
      <Cell
        label="Weighted attack-path exposure"
        value={surface.exposure.toFixed(1)}
        hint={`Baseline ${MODEL.baselineExposure}`}
        tone="accent"
      />
      <Cell
        label="Attacker states / transitions"
        value={`${MODEL.attackerStates} / ${MODEL.transitions}`}
        hint="Full reachability model"
      />
    </div>
  )
}
