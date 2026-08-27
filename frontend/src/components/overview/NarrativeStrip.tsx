import { ChevronRight } from 'lucide-react'

import { MODEL } from '@/data/model'
import { cn } from '@/lib/cn'
import { useAppState } from '@/state/appState'
import type { PageId } from '@/state/appState'

export function NarrativeStrip() {
  const { surface, ranked, combined, navigate } = useAppState()

  const steps: { value: string; label: string; tone: string; page: PageId }[] = [
    {
      value: String(MODEL.totalFindings),
      label: 'Vulnerability findings',
      tone: 'text-ink',
      page: 'vulnerabilities',
    },
    {
      value: String(surface.paths),
      label: 'Reachable attack paths',
      tone: 'text-warn',
      page: 'paths',
    },
    {
      value: `${surface.criticalReachable}/${MODEL.totalCritical}`,
      label: 'Critical assets exposed',
      tone: 'text-crit',
      page: 'assets',
    },
    {
      value: String(ranked.length),
      label: 'Candidate actions',
      tone: 'text-accent',
      page: 'hardening',
    },
    {
      value: String(combined.pathsCut),
      label: 'Paths cut by the work order',
      tone: 'text-safe',
      page: 'hardening',
    },
  ]

  return (
    <nav
      aria-label="Analysis pipeline"
      className="flex flex-col gap-1 rounded-xl border border-line bg-surface/70 p-2 sm:flex-row sm:items-stretch"
    >
      {steps.map((step, i) => (
        <div key={step.label} className="flex min-w-0 flex-1 items-center">
          <button
            type="button"
            onClick={() => navigate(step.page)}
            className="min-w-0 flex-1 rounded-lg px-3 py-2.5 text-left transition hover:bg-surface-2"
          >
            <p className={cn('text-xl font-semibold leading-none tracking-tight tabular', step.tone)}>
              {step.value}
            </p>
            <p className="mt-1.5 truncate text-[0.6875rem] leading-tight text-ink-dim">
              {step.label}
            </p>
          </button>
          {i < steps.length - 1 && (
            <ChevronRight
              size={15}
              aria-hidden="true"
              className="mx-1 hidden shrink-0 text-ink-dim sm:block"
            />
          )}
        </div>
      ))}
    </nav>
  )
}
