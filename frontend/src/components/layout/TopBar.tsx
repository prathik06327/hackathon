import {
  Bell,
  CircleCheckBig,
  EllipsisVertical,
  Menu,
  Rocket,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Modal } from '@/components/common/Modal'
import { BackendStatusPill } from '@/components/layout/BackendStatusPill'
import { Button } from '@/components/common/ui'
import { MODEL } from '@/data/model'
import { NAV_ENTRIES } from '@/navigation'
import { useAppState } from '@/state/appState'

function OverflowMenu() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { pushToast, setEntryPoints, setBudget } = useAppState()

  useEffect(() => {
    if (!open) return
    const onClick = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const items = [
    {
      label: 'Reset analysis parameters',
      run: () => {
        setEntryPoints(['internet', 'contractor', 'employee', 'vendor-vpn', 'remote-gateway', 'guest-wifi', 'kiosk'])
        setBudget(MODEL.defaultBudget)
        pushToast({ tone: 'info', title: 'Parameters reset', body: 'All entry points in scope, budget back to 18 cost units.' })
      },
    },
    {
      label: 'Export work order (simulated)',
      run: () =>
        pushToast({
          tone: 'info',
          title: 'Export simulated',
          body: 'Report generation is out of scope for this demonstration build.',
        }),
    },
    {
      label: 'Model provenance',
      run: () =>
        pushToast({
          tone: 'info',
          title: `${MODEL.utility}`,
          body: `${MODEL.totalAssets} assets · ${MODEL.transitions} transitions · ${MODEL.totalFindings} findings. Demonstration data.`,
        }),
    },
  ]

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="More actions"
        onClick={() => setOpen((v) => !v)}
        className="rounded-lg border border-line bg-surface-2 p-2 text-ink-dim transition hover:border-line-strong hover:text-ink"
      >
        <EllipsisVertical size={16} aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-line-strong bg-surface-2 py-1 shadow-2xl shadow-black/60"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                item.run()
                setOpen(false)
              }}
              className="block w-full px-4 py-2 text-left text-sm text-ink-muted transition hover:bg-surface-3 hover:text-ink"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function NotificationsButton() {
  const { pushToast, surface } = useAppState()
  return (
    <button
      type="button"
      aria-label="Notifications"
      onClick={() =>
        pushToast({
          tone: surface.criticalReachable > 0 ? 'warn' : 'success',
          title:
            surface.criticalReachable > 0
              ? `${surface.criticalReachable} of ${MODEL.totalCritical} safety-critical assets reachable`
              : 'No safety-critical assets reachable',
          body: `Analysis completed ${MODEL.lastAnalysis} against ${surface.selectedCount} of ${MODEL.totalEntryPoints} entry points.`,
        })
      }
      className="relative rounded-lg border border-line bg-surface-2 p-2 text-ink-dim transition hover:border-line-strong hover:text-ink"
    >
      <Bell size={16} aria-hidden="true" />
      {surface.criticalReachable > 0 && (
        <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-crit" />
      )}
    </button>
  )
}

export function TopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { page, combined, selectedActions, pushToast, markDeployed, deployed } = useAppState()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const current = NAV_ENTRIES.find((entry) => entry.id === page)

  const canDeploy = selectedActions.length > 0

  const confirmDeployment = () => {
    setConfirmOpen(false)
    markDeployed()
    pushToast({
      tone: 'success',
      title: 'Deployment simulated',
      body: `${combined.actions} hardening actions staged · ${combined.pathsCut} attack paths eliminated · ${combined.exposureCutPct}% weighted exposure reduction.`,
    })
  }

  return (
    <>
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-line bg-base/85 px-4 py-3 backdrop-blur-xl lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation"
          className="rounded-lg border border-line bg-surface-2 p-2 text-ink-muted transition hover:text-ink lg:hidden"
        >
          <Menu size={16} aria-hidden="true" />
        </button>

        <div className="min-w-0 flex-1">
          <p className="eyebrow text-[0.625rem] text-ink-dim">{MODEL.utility}</p>
          <p className="truncate text-sm font-semibold text-ink">{current?.label}</p>
        </div>

        <span className="hidden items-center gap-2 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 md:inline-flex">
          <ShieldCheck size={13} className="text-safe" aria-hidden="true" />
          <span className="eyebrow text-[0.625rem] text-ink-muted">Demo environment</span>
        </span>

        <BackendStatusPill />
        <NotificationsButton />
        <OverflowMenu />

        <Button
          variant="primary"
          onClick={() => setConfirmOpen(true)}
          disabled={!canDeploy}
          title={canDeploy ? undefined : 'Increase the operational budget to select actions'}
        >
          {deployed ? (
            <CircleCheckBig size={15} aria-hidden="true" />
          ) : (
            <Rocket size={15} aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {deployed ? 'Redeploy Recommendations' : 'Deploy Recommendations'}
          </span>
          <span className="sm:hidden">Deploy</span>
        </Button>
      </header>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        eyebrow="Ready to deploy?"
        title="Simulate the recommended work order"
        footer={
          <>
            <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={confirmDeployment}>
              <Rocket size={15} aria-hidden="true" />
              Simulate Deployment
            </Button>
          </>
        }
      >
        <dl className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-line bg-surface-2 px-3 py-3">
            <dt className="eyebrow text-[0.625rem] text-ink-dim">Actions</dt>
            <dd className="mt-1 text-2xl font-semibold tabular text-ink">{combined.actions}</dd>
          </div>
          <div className="rounded-xl border border-line bg-surface-2 px-3 py-3">
            <dt className="eyebrow text-[0.625rem] text-ink-dim">Paths cut</dt>
            <dd className="mt-1 text-2xl font-semibold tabular text-safe">{combined.pathsCut}</dd>
          </div>
          <div className="rounded-xl border border-line bg-surface-2 px-3 py-3">
            <dt className="eyebrow text-[0.625rem] text-ink-dim">Exposure cut</dt>
            <dd className="mt-1 text-2xl font-semibold tabular text-accent">
              {combined.exposureCutPct}%
            </dd>
          </div>
        </dl>

        <ul className="mt-4 flex flex-col gap-1.5">
          {selectedActions.map((action) => (
            <li key={action.id} className="flex items-start gap-2 text-sm text-ink-muted">
              <CircleCheckBig size={14} className="mt-0.5 shrink-0 text-safe" aria-hidden="true" />
              <span className="min-w-0 flex-1">{action.title}</span>
              <span className="shrink-0 tabular text-xs text-ink-dim">{action.cost}u</span>
            </li>
          ))}
        </ul>

        <p className="mt-4 rounded-lg border border-warn/25 bg-warn/[0.06] px-3 py-2.5 text-xs leading-relaxed text-warn">
          Deployment is simulated in this demonstration. No device configuration is changed and no
          change request is raised.
        </p>
      </Modal>
    </>
  )
}
