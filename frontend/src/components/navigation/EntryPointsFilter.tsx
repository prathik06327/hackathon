import { Check, CircleHelp } from 'lucide-react'
import { useId } from 'react'

import { Tooltip } from '@/components/common/Tooltip'
import { ENTRY_POINTS } from '@/data/entryPoints'
import { cn } from '@/lib/cn'
import { useAppState } from '@/state/appState'
import type { EntryPoint } from '@/types'

function CheckboxWithTooltip({
  entry,
  checked,
  onToggle,
}: {
  entry: EntryPoint
  checked: boolean
  onToggle: () => void
}) {
  const id = useId()
  return (
    <li className="flex items-center gap-2">
      <label
        htmlFor={id}
        className={cn(
          'group flex flex-1 cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 transition',
          checked ? 'text-ink' : 'text-ink-dim',
          'hover:bg-surface-2',
        )}
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={cn(
            'grid h-4 w-4 shrink-0 place-items-center rounded border transition-all duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface',
            checked ? 'border-accent bg-accent text-void' : 'border-line-strong bg-surface-2',
          )}
        >
          {checked && <Check size={11} strokeWidth={3.5} />}
        </span>
        <span className="min-w-0 flex-1 truncate text-[0.8125rem] leading-tight">
          {entry.label}
        </span>
        <span className="shrink-0 text-[0.6875rem] tabular text-ink-dim">{entry.paths}</span>
      </label>
      <Tooltip
        side="right"
        content={
          <>
            <span className="mb-1 block font-semibold text-ink">{entry.label}</span>
            {entry.description}
            <span className="mt-1.5 block text-ink-dim">
              {entry.paths} paths · {entry.exposure.toFixed(1)} exposure ·{' '}
              {entry.reachesCritical.length > 0
                ? `reaches ${entry.reachesCritical.length} safety-critical ${entry.reachesCritical.length === 1 ? 'asset' : 'assets'}`
                : 'no safety-critical reach'}
            </span>
          </>
        }
      >
        <CircleHelp
          size={13}
          className="text-ink-dim transition hover:text-accent"
          aria-label={`About ${entry.label}`}
        />
      </Tooltip>
    </li>
  )
}

export function EntryPointsFilter() {
  const { entryPointIds, toggleEntryPoint, setEntryPoints, surface } = useAppState()
  const allSelected = entryPointIds.length === ENTRY_POINTS.length

  return (
    <div className="px-3">
      <ul className="flex flex-col gap-0.5">
        {ENTRY_POINTS.map((entry) => (
          <CheckboxWithTooltip
            key={entry.id}
            entry={entry}
            checked={entryPointIds.includes(entry.id)}
            onToggle={() => toggleEntryPoint(entry.id)}
          />
        ))}
      </ul>

      <div className="mt-2 flex items-center justify-between gap-2 px-2">
        <p className="text-[0.6875rem] tabular text-ink-dim">
          {surface.paths} reachable {surface.paths === 1 ? 'path' : 'paths'}
        </p>
        <button
          type="button"
          onClick={() =>
            setEntryPoints(allSelected ? [] : ENTRY_POINTS.map((entry) => entry.id))
          }
          className="rounded text-[0.6875rem] font-semibold text-accent transition hover:text-accent/80"
        >
          {allSelected ? 'Clear all' : 'Select all'}
        </button>
      </div>
    </div>
  )
}
