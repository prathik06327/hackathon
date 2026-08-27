import { SlidersHorizontal } from 'lucide-react'
import { useId } from 'react'

import { MODEL } from '@/data/model'
import { useAppState } from '@/state/appState'

function BudgetSlider() {
  const { budget, setBudget, selectedActions, combined } = useAppState()
  const id = useId()
  const percent = (budget / MODEL.maxBudget) * 100

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[0.8125rem] text-ink-muted">
          Operational budget
        </label>
        <span className="tabular text-sm font-semibold text-accent">
          {budget} <span className="text-[0.6875rem] font-normal text-ink-dim">cost units</span>
        </span>
      </div>

      <input
        id={id}
        type="range"
        min={0}
        max={MODEL.maxBudget}
        step={1}
        value={budget}
        onChange={(event) => setBudget(Number(event.target.value))}
        aria-valuetext={`${budget} cost units, ${selectedActions.length} actions selected`}
        className="mt-3 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface-3 accent-accent outline-none"
        style={{
          background: `linear-gradient(90deg, var(--color-accent) 0%, var(--color-accent) ${percent}%, var(--color-surface-3) ${percent}%, var(--color-surface-3) 100%)`,
        }}
      />

      <div className="mt-1 flex justify-between text-[0.625rem] tabular text-ink-dim">
        <span>0</span>
        <span>{MODEL.maxBudget}</span>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-line bg-surface-2/60 px-2.5 py-2">
          <dt className="text-[0.625rem] uppercase tracking-wider text-ink-dim">Actions</dt>
          <dd className="tabular text-sm font-semibold text-ink">{selectedActions.length}</dd>
        </div>
        <div className="rounded-lg border border-line bg-surface-2/60 px-2.5 py-2">
          <dt className="text-[0.625rem] uppercase tracking-wider text-ink-dim">Paths cut</dt>
          <dd className="tabular text-sm font-semibold text-safe">{combined.pathsCut}</dd>
        </div>
      </dl>
    </div>
  )
}

export function RemediationConstraints() {
  const { combined, budget, selectedActions, ranked } = useAppState()
  const spent = combined.cost
  const remaining = budget - spent
  const allSelected = selectedActions.length === ranked.length

  return (
    <div className="px-5">
      <BudgetSlider />
      <p className="mt-3 flex items-start gap-1.5 text-[0.6875rem] leading-relaxed text-ink-dim">
        <SlidersHorizontal size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          {budget === 0
            ? 'No budget allocated — the work order is empty.'
            : allSelected
              ? `All ${ranked.length} candidate actions fit within the budget.`
              : `Engine spends ${spent} of ${budget} units. The remaining ${remaining} ${remaining === 1 ? 'unit is' : 'units are'} too small for the next candidate action.`}
        </span>
      </p>
    </div>
  )
}
