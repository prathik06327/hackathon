import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'

import { cn } from '@/lib/cn'
import { useAppState } from '@/state/appState'

const TONE = {
  success: { icon: CheckCircle2, ring: 'border-safe/40', accent: 'text-safe' },
  info: { icon: Info, ring: 'border-accent/40', accent: 'text-accent' },
  warn: { icon: TriangleAlert, ring: 'border-warn/40', accent: 'text-warn' },
} as const

export function ToastStack() {
  const { toasts, dismissToast } = useAppState()

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-6 right-6 z-110 flex w-full max-w-sm flex-col gap-3"
    >
      {toasts.map((toast) => {
        const tone = TONE[toast.tone]
        const Icon = tone.icon
        return (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto flex items-start gap-3 rounded-xl border bg-surface-2/95 p-4 shadow-2xl shadow-black/60 backdrop-blur',
              tone.ring,
            )}
          >
            <Icon size={18} className={cn('mt-0.5 shrink-0', tone.accent)} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">{toast.title}</p>
              {toast.body && (
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{toast.body}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded p-1 text-ink-dim transition hover:text-ink"
            >
              <X size={14} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
