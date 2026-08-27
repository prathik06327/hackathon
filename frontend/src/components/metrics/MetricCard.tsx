import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { AnimatedNumber } from '@/components/common/ui'
import { cn } from '@/lib/cn'

export type MetricTone = 'accent' | 'crit' | 'warn' | 'safe'

const TONE = {
  accent: { accent: 'bg-accent', text: 'text-accent', ring: 'border-accent/25 bg-accent/10' },
  crit: { accent: 'bg-crit', text: 'text-crit', ring: 'border-crit/25 bg-crit/10' },
  warn: { accent: 'bg-warn', text: 'text-warn', ring: 'border-warn/25 bg-warn/10' },
  safe: { accent: 'bg-safe', text: 'text-safe', ring: 'border-safe/25 bg-safe/10' },
} as const

export interface MetricCardProps {
  icon: LucideIcon
  value: number
  /** Rendered instead of the animated number, e.g. "4 / 4". */
  display?: ReactNode
  decimals?: number
  label: string
  caption: string
  tone: MetricTone
  onClick?: () => void
}

export function MetricCard({
  icon: Icon,
  value,
  display,
  decimals = 0,
  label,
  caption,
  tone,
  onClick,
}: MetricCardProps) {
  const palette = TONE[tone]

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group relative overflow-hidden rounded-xl border border-line bg-surface p-5 text-left transition-all duration-200',
        'hover:-translate-y-0.5 hover:border-line-strong hover:shadow-xl hover:shadow-black/40',
      )}
    >
      <span
        aria-hidden="true"
        className={cn('absolute left-0 top-0 h-full w-[3px]', palette.accent)}
      />

      <div className="flex items-start justify-between gap-3">
        <div
          className={cn(
            'grid h-9 w-9 shrink-0 place-items-center rounded-lg border',
            palette.ring,
          )}
        >
          <Icon size={17} className={palette.text} aria-hidden="true" />
        </div>
      </div>

      <p className={cn('mt-4 text-[2.35rem] font-semibold leading-none tracking-tight tabular', palette.text)}>
        {display ?? <AnimatedNumber value={value} decimals={decimals} />}
      </p>
      <p className="mt-2.5 text-sm font-medium text-ink">{label}</p>
      <p className="mt-1 text-xs leading-relaxed text-ink-dim">{caption}</p>
    </button>
  )
}

export function MetricCardGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
}
