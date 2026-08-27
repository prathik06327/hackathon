import { ChevronDown, Search, SearchX } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { useCountUp } from '@/hooks/useCountUp'
import { cn } from '@/lib/cn'

/* ---------------------------------- Badge --------------------------------- */

export function Badge({
  children,
  className,
  title,
}: {
  children: ReactNode
  className?: string
  title?: string
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wider',
        'border-line-strong bg-surface-2 text-ink-muted',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function StatusBadge({
  tone,
  children,
}: {
  tone: 'critical' | 'warn' | 'safe' | 'neutral' | 'info'
  children: ReactNode
}) {
  const map = {
    critical: 'border-crit/40 bg-crit/10 text-crit',
    warn: 'border-warn/40 bg-warn/10 text-warn',
    safe: 'border-safe/40 bg-safe/10 text-safe',
    info: 'border-info/40 bg-info/10 text-info',
    neutral: 'border-line-strong bg-surface-2 text-ink-muted',
  } as const
  return <Badge className={map[tone]}>{children}</Badge>
}

/* --------------------------------- Button --------------------------------- */

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      'bg-accent text-void hover:bg-accent/90 border-accent font-semibold shadow-lg shadow-accent/20',
    secondary:
      'bg-surface-2 text-ink border-line-strong hover:border-accent/50 hover:text-accent',
    ghost: 'bg-transparent text-ink-muted border-transparent hover:text-ink hover:bg-surface-2',
    danger: 'bg-crit/15 text-crit border-crit/40 hover:bg-crit/25',
  } as const

  return (
    <button
      type="button"
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg border transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm',
        variants[variant],
        className,
      )}
    />
  )
}

/* ------------------------------ AnimatedNumber ---------------------------- */

export function AnimatedNumber({
  value,
  decimals = 0,
  duration = 900,
  className,
  suffix,
  prefix,
}: {
  value: number
  decimals?: number
  duration?: number
  className?: string
  suffix?: string
  prefix?: string
}) {
  const animated = useCountUp(value, duration, decimals)
  return (
    <span className={cn('tabular', className)}>
      {prefix}
      {animated.toFixed(decimals)}
      {suffix}
    </span>
  )
}

/* -------------------------------- SearchInput ----------------------------- */

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  label,
  className,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  label: string
  className?: string
}) {
  const id = useId()
  return (
    <div className={cn('relative', className)}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Search
        size={15}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-dim"
        aria-hidden="true"
      />
      <input
        id={id}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-line bg-surface-2 py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-dim transition focus:border-accent/50 focus:outline-none"
      />
    </div>
  )
}

/* ------------------------------ FilterDropdown ---------------------------- */

export function FilterDropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full appearance-none rounded-lg border border-line bg-surface-2 py-2 pl-3 pr-8 text-sm text-ink transition focus:border-accent/50 focus:outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} className="bg-surface-2">
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-dim"
      />
    </div>
  )
}

/* -------------------------------- EmptyState ------------------------------ */

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <div className="rounded-xl border border-line bg-surface-2 p-3">
        <SearchX size={22} className="text-ink-dim" aria-hidden="true" />
      </div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="max-w-sm text-xs leading-relaxed text-ink-muted">{body}</p>
    </div>
  )
}

/* ------------------------------- LoadingState ----------------------------- */

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-4 px-6 py-24"
    >
      <div className="h-1 w-40 overflow-hidden rounded-full bg-surface-3">
        <div className="anim-sweep h-full w-1/2 rounded-full bg-accent" />
      </div>
      <p className="text-xs text-ink-muted">{label}</p>
    </div>
  )
}

/* ------------------------------ Section headers --------------------------- */

export function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow text-ink-dim">{children}</p>
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1.5 text-accent">{eyebrow}</p>}
        <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/* ------------------------------- ProgressBar ------------------------------ */

export function ProgressBar({
  value,
  tone = 'accent',
  className,
  label,
}: {
  value: number
  tone?: 'accent' | 'crit' | 'warn' | 'safe'
  className?: string
  label?: string
}) {
  const colors = {
    accent: 'bg-accent',
    crit: 'bg-crit',
    warn: 'bg-warn',
    safe: 'bg-safe',
  } as const
  return (
    <div
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-3', className)}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn('h-full rounded-full transition-all duration-700 ease-out', colors[tone])}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  )
}

/* --------------------------------- StatPair ------------------------------- */

export function StatPair({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string
  value: ReactNode
  hint?: string
  tone?: 'default' | 'crit' | 'safe' | 'accent'
}) {
  const tones = {
    default: 'text-ink',
    crit: 'text-crit',
    safe: 'text-safe',
    accent: 'text-accent',
  } as const
  return (
    <div className="min-w-0">
      <p className="eyebrow text-ink-dim">{label}</p>
      <p className={cn('mt-1.5 text-xl font-semibold tracking-tight tabular', tones[tone])}>
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-ink-dim">{hint}</p>}
    </div>
  )
}
