import { Check, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { PageHeader } from '@/components/common/PageHeader'
import { AnimatedNumber, Badge, Button, SectionHeader, StatusBadge } from '@/components/common/ui'
import { MODEL } from '@/data/model'
import { cn } from '@/lib/cn'
import { EFFORT_CLASS } from '@/lib/format'
import { simulateAction } from '@/lib/scoring'
import { useAppState } from '@/state/appState'

const WHAT_IF_IDS = [
  'isolate-contractor',
  'restrict-hmi-plc',
  'disable-legacy-remote',
  'patch-eng-workstation',
  'vendor-mfa',
  'segment-historian',
]

function StateColumn({
  eyebrow,
  tone,
  paths,
  exposure,
  critical,
}: {
  eyebrow: string
  tone: 'crit' | 'safe'
  paths: number
  exposure: number
  critical: number
}) {
  return (
    <div
      className={cn(
        'rounded-xl border p-5',
        tone === 'crit' ? 'border-crit/25 bg-crit/[0.05]' : 'border-safe/25 bg-safe/[0.05]',
      )}
    >
      <p className={cn('eyebrow', tone === 'crit' ? 'text-crit' : 'text-safe')}>{eyebrow}</p>
      <dl className="mt-4 flex flex-col gap-4">
        <div>
          <dd className="text-3xl font-semibold leading-none tracking-tight text-ink">
            <AnimatedNumber value={paths} duration={700} />
          </dd>
          <dt className="mt-1.5 text-xs text-ink-dim">reachable attack paths</dt>
        </div>
        <div>
          <dd className="text-xl font-semibold leading-none tracking-tight text-ink">
            <AnimatedNumber value={exposure} decimals={1} duration={700} />
          </dd>
          <dt className="mt-1.5 text-xs text-ink-dim">weighted exposure</dt>
        </div>
        <div>
          <dd className="text-xl font-semibold leading-none tracking-tight text-ink tabular">
            {critical} / {MODEL.totalCritical}
          </dd>
          <dt className="mt-1.5 text-xs text-ink-dim">critical assets reachable</dt>
        </div>
      </dl>
    </div>
  )
}

export function WhatIf() {
  const { ranked, surface, navigate } = useAppState()
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const options = useMemo(
    () => WHAT_IF_IDS.map((id) => ranked.find((a) => a.id === id)).filter((a) => a !== undefined),
    [ranked],
  )

  const action = selectedId ? (ranked.find((a) => a.id === selectedId) ?? null) : null
  const simulated = useMemo(() => simulateAction(action, surface), [action, surface])

  const chartData = [
    { name: 'Attack paths', before: surface.paths, after: simulated.paths },
    { name: 'Weighted exposure', before: surface.exposure, after: simulated.exposure },
    {
      name: 'Critical reachable',
      before: surface.criticalReachable,
      after: simulated.criticalReachable,
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="What-If Analysis"
        subtitle="Test a hardening action before changing the network. Simulated results are derived from the same path-cut model that produces the work order."
        status={action ? 'Simulation active' : 'Baseline'}
        meta={`${surface.selectedCount} of ${MODEL.totalEntryPoints} entry points in scope`}
        actions={
          action ? (
            <Button onClick={() => setSelectedId(null)}>
              <RotateCcw size={14} aria-hidden="true" />
              Reset to baseline
            </Button>
          ) : undefined
        }
      />

      <section className="panel p-5">
        <SectionHeader
          eyebrow="Candidate controls"
          title="Select an action to simulate"
          subtitle="Each option removes specific transitions from the model and the metrics recompute against the current entry-point selection."
        />
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {options.map((option) => {
            const active = option.id === selectedId
            return (
              <li key={option.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(active ? null : option.id)}
                  aria-pressed={active}
                  className={cn(
                    'flex h-full w-full flex-col items-start gap-2.5 rounded-xl border p-4 text-left transition-all duration-200',
                    active
                      ? 'border-accent bg-accent/[0.07] ring-1 ring-accent/40'
                      : 'border-line bg-surface-2/40 hover:border-line-strong hover:bg-surface-2',
                  )}
                >
                  <span className="flex w-full items-start justify-between gap-2">
                    <span className="text-sm font-medium leading-snug text-ink">
                      {option.title}
                    </span>
                    {active && (
                      <Check size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                    )}
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    <Badge className={EFFORT_CLASS[option.effort]}>{option.effort}</Badge>
                    <Badge>{option.cost} units</Badge>
                    <Badge className="border-crit/40 bg-crit/10 text-crit">
                      −{option.pathsCut} paths
                    </Badge>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <StateColumn
          eyebrow="Current state"
          tone="crit"
          paths={surface.paths}
          exposure={surface.exposure}
          critical={surface.criticalReachable}
        />
        <StateColumn
          eyebrow={action ? 'Simulated state' : 'Simulated state — no action selected'}
          tone="safe"
          paths={simulated.paths}
          exposure={simulated.exposure}
          critical={simulated.criticalReachable}
        />
      </div>

      <section className="panel p-5">
        <SectionHeader
          title="Attack-path exposure, before and after"
          subtitle="Critical-asset counts are on the same axis for compactness; the shape of the reduction is the point."
        />
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 24 }}>
              <CartesianGrid horizontal={false} stroke="#1a2434" />
              <XAxis type="number" stroke="#5e6c83" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis
                type="category"
                dataKey="name"
                stroke="#93a1b8"
                fontSize={11}
                width={130}
                tickLine={false}
                axisLine={false}
              />
              <RechartsTooltip
                cursor={{ fill: 'rgba(34,211,238,0.05)' }}
                contentStyle={{
                  background: '#101725',
                  border: '1px solid #243145',
                  borderRadius: 10,
                  fontSize: 12,
                }}
                labelStyle={{ color: '#e8eef8' }}
              />
              <Bar dataKey="before" name="Before" fill="#f43f5e" radius={[0, 4, 4, 0]} barSize={14}>
                {chartData.map((entry) => (
                  <Cell key={`before-${entry.name}`} fill="#f43f5e" />
                ))}
              </Bar>
              <Bar dataKey="after" name="After" fill="#10b981" radius={[0, 4, 4, 0]} barSize={14}>
                {chartData.map((entry) => (
                  <Cell key={`after-${entry.name}`} fill="#10b981" />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-3 flex gap-4 text-xs text-ink-dim">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-crit" aria-hidden="true" /> Before
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-safe" aria-hidden="true" /> After
          </span>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Paths cut', value: simulated.pathsCut, tone: 'text-crit', decimals: 0, suffix: '' },
          {
            label: 'Exposure reduction',
            value: simulated.exposureCutPct,
            tone: 'text-accent',
            decimals: 1,
            suffix: '%',
          },
          {
            label: 'Critical assets de-risked',
            value: simulated.criticalDerisked,
            tone: 'text-safe',
            decimals: 0,
            suffix: '',
          },
        ].map((stat) => (
          <div key={stat.label} className="panel p-5">
            <p className="eyebrow text-ink-dim">{stat.label}</p>
            <p className={cn('mt-2 text-3xl font-semibold tracking-tight', stat.tone)}>
              <AnimatedNumber
                value={stat.value}
                decimals={stat.decimals}
                suffix={stat.suffix}
                duration={700}
              />
            </p>
          </div>
        ))}
      </section>

      {action && (
        <section className="panel p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-2xl">
              <p className="eyebrow text-accent">Simulation basis</p>
              <p className="mt-1.5 text-sm font-semibold text-ink">{action.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{action.rationale}</p>
              <p className="mt-3 text-xs text-ink-dim">
                Figures scale with the current entry-point selection, so deselecting entry points in
                the sidebar reduces the modelled benefit of this action.
              </p>
            </div>
            <div className="flex flex-col items-start gap-2">
              <StatusBadge tone="safe">Simulated only — nothing is changed</StatusBadge>
              <Button
                variant="secondary"
                onClick={() => navigate('hardening', { focusAction: action.id })}
              >
                Open in work order
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
