import { ArrowRight, ShieldCheck } from 'lucide-react'

import { Button } from '@/components/common/ui'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useAppState } from '@/state/appState'

/** Converging-routes visual: many attacker paths funnelling into one boundary. */
function RouteVisual() {
  const reduced = usePrefersReducedMotion()

  const routes = [
    'M 6 18 C 60 18, 92 54, 150 60',
    'M 6 44 C 60 44, 96 58, 150 62',
    'M 6 70 C 60 70, 96 66, 150 64',
    'M 6 96 C 60 96, 92 72, 150 66',
    'M 6 122 C 60 122, 92 80, 150 68',
  ]

  return (
    <svg
      viewBox="0 0 300 140"
      className="h-full w-full"
      aria-label="Five attacker routes converging on a single boundary, which is then cut"
      role="img"
    >
      <defs>
        <linearGradient id="route-fade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.85" />
        </linearGradient>
      </defs>

      {routes.map((d, i) => (
        <g key={d}>
          <path
            id={`insight-route-${i}`}
            d={d}
            fill="none"
            stroke="url(#route-fade)"
            strokeWidth={1.4}
          />
          {!reduced && (
            <circle r={2} fill="#f43f5e">
              <animateMotion dur="3s" begin={`${i * 0.35}s`} repeatCount="indefinite">
                <mpath href={`#insight-route-${i}`} />
              </animateMotion>
            </circle>
          )}
        </g>
      ))}

      {/* The boundary being cut */}
      <line x1={168} y1={26} x2={168} y2={114} stroke="#22d3ee" strokeWidth={1} strokeOpacity={0.35} strokeDasharray="4 4" />
      <circle cx={168} cy={64} r={26} fill="rgba(34,211,238,0.07)" stroke="#22d3ee" strokeOpacity={0.4} />
      {!reduced && (
        <circle cx={168} cy={64} r={26} fill="none" stroke="#22d3ee" strokeOpacity={0.5} className="anim-breathe" />
      )}
      <path
        d="M 160 56 L 176 72 M 176 56 L 160 72"
        stroke="#22d3ee"
        strokeWidth={2}
        strokeLinecap="round"
      />

      {/* Nothing continues past the boundary */}
      <path d="M 196 64 L 286 64" stroke="#243145" strokeWidth={1.2} strokeDasharray="3 6" />
      <rect x={252} y={48} width={34} height={32} rx={7} fill="rgba(16,23,37,0.9)" stroke="#243145" />
      <text x={269} y={68} fontSize={13} fill="#5e6c83" textAnchor="middle">
        ◉
      </text>
      <text x={269} y={92} fontSize={7.5} fill="#3d4a5e" textAnchor="middle" letterSpacing="0.8">
        OT ASSETS
      </text>
    </svg>
  )
}

export function ExecutiveInsight() {
  const { ranked, navigate } = useAppState()
  const top = ranked[0]

  return (
    <section
      aria-label="Executive insight"
      className="relative overflow-hidden rounded-2xl border border-accent/20 bg-gradient-to-br from-surface-2 via-surface to-surface p-6 lg:p-7"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-accent/[0.07] blur-3xl"
      />

      <div className="relative grid gap-7 lg:grid-cols-[1.15fr_1fr] lg:items-center">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-2 text-accent">
            <ShieldCheck size={13} aria-hidden="true" />
            The defensible move
          </p>

          <h2 className="mt-3 text-2xl font-semibold leading-snug tracking-tight text-ink lg:text-[1.7rem]">
            Fix the contractor laptop boundary first.
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-muted">
            One low-effort network isolation action cuts{' '}
            <span className="font-semibold text-crit tabular">{top.pathsCut}</span> reachable attack
            paths to OT assets and removes{' '}
            <span className="font-semibold text-ink tabular">{top.criticalDerisked.length}</span> of
            the four safety-critical assets from the attacker&apos;s reach.
          </p>

          <ul className="mt-5 flex flex-wrap gap-2">
            {['High impact', 'Low effort', 'No downtime'].map((chip) => (
              <li
                key={chip}
                className="rounded-lg border border-safe/25 bg-safe/[0.07] px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-wider text-safe"
              >
                {chip}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Button variant="primary" onClick={() => navigate('hardening', { focusAction: top.id })}>
              View Hardening Plan
              <ArrowRight size={15} aria-hidden="true" />
            </Button>
            <p className="tabular text-xs text-ink-dim">
              {top.cost} cost units · efficiency {top.efficiency.toFixed(2)} · rank #{top.rank} of{' '}
              {ranked.length}
            </p>
          </div>
        </div>

        <div className="h-40 min-w-0 rounded-xl border border-line bg-void/40 p-3 lg:h-44">
          <RouteVisual />
        </div>
      </div>
    </section>
  )
}
