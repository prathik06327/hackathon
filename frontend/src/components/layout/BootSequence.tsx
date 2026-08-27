import { Check, ShieldHalf } from 'lucide-react'
import { useEffect, useState } from 'react'

import { MODEL } from '@/data/model'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { cn } from '@/lib/cn'

const STEPS = [
  'Loading asset inventory',
  'Loading vulnerability data',
  'Building attack graph',
  'Computing reachability',
  'Evaluating hardening actions',
]

const STEP_MS = 300

/** ~1.8s initialisation sequence. Skippable, and instant under reduced motion. */
export function BootSequence({ onDone }: { onDone: () => void }) {
  const reduced = usePrefersReducedMotion()
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (reduced) {
      onDone()
      return
    }
    if (step > STEPS.length) return

    const timer = window.setTimeout(
      () => {
        if (step === STEPS.length) {
          onDone()
        } else {
          setStep((s) => s + 1)
        }
      },
      step === STEPS.length ? 420 : STEP_MS,
    )
    return () => window.clearTimeout(timer)
  }, [step, reduced, onDone])

  const progress = Math.round((step / STEPS.length) * 100)

  return (
    <div className="fixed inset-0 z-200 grid place-items-center bg-base px-6">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-3">
          <div className="relative">
            <span className="anim-pulse-ring absolute inset-0 rounded-xl bg-accent/25" />
            <div className="relative grid h-11 w-11 place-items-center rounded-xl border border-accent/40 bg-accent/10">
              <ShieldHalf size={21} className="text-accent" aria-hidden="true" />
            </div>
          </div>
          <div>
            <p className="text-lg font-semibold tracking-tight text-ink">MunicipalShield</p>
            <p className="eyebrow mt-0.5 text-[0.625rem] text-accent">
              Initializing defense model
            </p>
          </div>
        </div>

        <ul className="flex flex-col gap-2.5" aria-live="polite">
          {STEPS.map((label, i) => {
            const done = i < step
            const active = i === step
            return (
              <li
                key={label}
                className={cn(
                  'flex items-center gap-3 text-sm transition-all duration-300',
                  done ? 'text-ink' : active ? 'text-ink-muted' : 'text-ink-dim opacity-45',
                )}
              >
                <span
                  className={cn(
                    'grid h-4 w-4 shrink-0 place-items-center rounded-full border transition-colors',
                    done ? 'border-safe bg-safe/15 text-safe' : 'border-line-strong',
                  )}
                >
                  {done && <Check size={10} strokeWidth={3.5} />}
                </span>
                <span className="flex-1">{label}</span>
                {active && (
                  <span className="eyebrow text-[0.625rem] text-accent">Running</span>
                )}
              </li>
            )
          })}
        </ul>

        <div className="mt-7 h-1 w-full overflow-hidden rounded-full bg-surface-3">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-3 flex items-center justify-between">
          <p className="tabular text-[0.6875rem] text-ink-dim">
            {step >= STEPS.length
              ? `Analysis complete · ${MODEL.baselinePaths} reachable paths`
              : `${progress}% · enumerating attacker paths…`}
          </p>
          <button
            type="button"
            onClick={onDone}
            className="rounded text-[0.6875rem] font-semibold text-ink-dim transition hover:text-accent"
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  )
}
