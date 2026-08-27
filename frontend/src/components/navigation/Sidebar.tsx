import { ShieldHalf } from 'lucide-react'

import { EntryPointsFilter } from '@/components/navigation/EntryPointsFilter'
import { RemediationConstraints } from '@/components/navigation/RemediationConstraints'
import { cn } from '@/lib/cn'
import { NAV_ENTRIES, type NavEntry } from '@/navigation'
import { useAppState } from '@/state/appState'

export function SidebarHeader() {
  return (
    <div className="border-b border-line px-5 pb-5 pt-6">
      <div className="flex items-start gap-3">
        <div className="relative shrink-0">
          <span className="anim-pulse-ring absolute inset-0 rounded-xl bg-accent/25" />
          <div className="relative grid h-10 w-10 place-items-center rounded-xl border border-accent/40 bg-accent/10">
            <ShieldHalf size={19} className="text-accent" aria-hidden="true" />
          </div>
        </div>
        <div className="min-w-0">
          <h1 className="text-[0.9375rem] font-semibold leading-tight tracking-tight text-ink">
            MunicipalShield
          </h1>
          <p className="mt-1 text-[0.6875rem] leading-snug text-ink-dim">
            Attack Path Intelligence for Critical Municipal Infrastructure
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-lg border border-safe/25 bg-safe/[0.06] px-2.5 py-1.5">
        <span className="relative flex h-1.5 w-1.5">
          <span className="anim-pulse-ring absolute inline-flex h-full w-full rounded-full bg-safe" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-safe" />
        </span>
        <span className="eyebrow text-[0.625rem] text-safe">Defense engine online</span>
      </div>
    </div>
  )
}

export function SectionDivider({ label }: { label: string }) {
  return (
    <div className="px-5 pb-2 pt-5">
      <p className="eyebrow text-[0.625rem] text-ink-dim">{label}</p>
    </div>
  )
}

function NavItem({ entry, active, onSelect }: { entry: NavEntry; active: boolean; onSelect: () => void }) {
  const Icon = entry.icon
  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-current={active ? 'page' : undefined}
        title={entry.hint}
        className={cn(
          'group relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-all duration-150',
          active
            ? 'bg-accent/10 font-semibold text-ink'
            : 'text-ink-muted hover:bg-surface-2 hover:text-ink',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full transition-all duration-200',
            active ? 'bg-accent opacity-100' : 'bg-accent opacity-0 group-hover:opacity-40',
          )}
        />
        <Icon
          size={16}
          aria-hidden="true"
          className={cn('shrink-0 transition-colors', active ? 'text-accent' : 'text-ink-dim group-hover:text-ink-muted')}
        />
        <span className="truncate">{entry.label}</span>
      </button>
    </li>
  )
}

export function SidebarNav() {
  const { page, navigate } = useAppState()
  return (
    <nav aria-label="Primary" className="px-3 pt-4">
      <ul className="flex flex-col gap-0.5">
        {NAV_ENTRIES.map((entry) => (
          <NavItem
            key={entry.id}
            entry={entry}
            active={page === entry.id}
            onSelect={() => navigate(entry.id)}
          />
        ))}
      </ul>
    </nav>
  )
}

export function Sidebar() {
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-surface/80 backdrop-blur-xl">
      <SidebarHeader />
      <SidebarNav />
      <div className="mx-5 mt-5 h-px hairline" />
      <SectionDivider label="Attacker entry points" />
      <EntryPointsFilter />
      <div className="mx-5 mt-4 h-px hairline" />
      <SectionDivider label="Remediation constraints" />
      <RemediationConstraints />
      <div className="mt-auto px-5 py-5">
        <p className="text-[0.625rem] leading-relaxed text-ink-dim">
          Simulated environment. All findings, topology and outcomes are demonstration data.
        </p>
      </div>
    </div>
  )
}
