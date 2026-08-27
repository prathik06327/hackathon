import { Plug, PlugZap, Unplug } from 'lucide-react'
import { useState } from 'react'

import { useBackendStatus, type BackendState } from '@/hooks/useBackendStatus'
import { cn } from '@/lib/cn'

const PRESENTATION: Record<
  BackendState,
  { label: string; dot: string; text: string; border: string; Icon: typeof Plug }
> = {
  checking: {
    label: 'Checking API',
    dot: 'bg-ink-dim',
    text: 'text-ink-muted',
    border: 'border-line',
    Icon: Plug,
  },
  online: {
    label: 'API connected',
    dot: 'bg-safe',
    text: 'text-safe',
    border: 'border-safe/30',
    Icon: PlugZap,
  },
  offline: {
    label: 'API offline',
    dot: 'bg-crit',
    text: 'text-crit',
    border: 'border-crit/30',
    Icon: Unplug,
  },
}

/**
 * Live indicator for backend reachability. Clicking re-probes immediately so a
 * user who has just started the API does not have to wait out the poll cycle.
 */
export function BackendStatusPill() {
  const { state, latencyMs, error, lastCheckedAt, baseUrl, refresh } = useBackendStatus()
  const [open, setOpen] = useState(false)
  const { label, dot, text, border, Icon } = PRESENTATION[state]

  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={refresh}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={`${label}. Click to re-check.`}
        className={cn(
          'inline-flex items-center gap-2 rounded-lg border bg-surface-2 px-2.5 py-1.5 transition hover:border-line-strong',
          border,
        )}
      >
        <span className="relative flex h-1.5 w-1.5">
          {state === 'online' && (
            <span className={cn('absolute inline-flex h-full w-full animate-ping rounded-full opacity-60', dot)} />
          )}
          <span className={cn('relative inline-flex h-1.5 w-1.5 rounded-full', dot)} />
        </span>
        <Icon size={13} className={text} aria-hidden="true" />
        <span className={cn('eyebrow hidden text-[0.625rem] sm:inline', text)}>{label}</span>
      </button>

      {open && (
        <div
          role="tooltip"
          className="pointer-events-none absolute right-0 top-full z-50 mt-2 w-64 rounded-lg border border-line-strong bg-surface-2 px-3 py-2 text-xs leading-relaxed text-ink-muted shadow-2xl shadow-black/60"
        >
          <p className={cn('font-semibold', text)}>{label}</p>
          <p className="mt-1 break-all text-ink-dim">{baseUrl}</p>
          {state === 'online' && latencyMs !== null && (
            <p className="mt-1 tabular">Health check round trip: {latencyMs} ms</p>
          )}
          {error && <p className="mt-1 text-crit">{error}</p>}
          {lastCheckedAt && (
            <p className="mt-1 text-ink-dim">
              Last checked {lastCheckedAt.toLocaleTimeString()}
            </p>
          )}
          <p className="mt-1.5 text-ink-dim">Click to re-check now.</p>
        </div>
      )}
    </div>
  )
}
