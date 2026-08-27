import type { ReactNode } from 'react'

export function PageHeader({
  title,
  subtitle,
  status,
  meta,
  actions,
}: {
  title: string
  subtitle: string
  status?: string
  meta?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
      <div className="min-w-0 max-w-3xl">
        <h1 className="text-[1.6rem] font-semibold leading-tight tracking-tight text-ink">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">{subtitle}</p>
        {status && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="relative flex h-1.5 w-1.5">
                <span className="anim-pulse-ring absolute inline-flex h-full w-full rounded-full bg-safe" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-safe" />
              </span>
              <span className="eyebrow text-[0.625rem] text-safe">{status}</span>
            </span>
            {meta && (
              <>
                <span className="h-3 w-px bg-line-strong" aria-hidden="true" />
                <span className="text-ink-dim">{meta}</span>
              </>
            )}
          </div>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
