const KIND_LABEL = {
  patch: 'Patch',
  rotate_credential: 'Credential',
  firewall: 'Segmentation',
}

const KIND_CLASS = {
  patch: 'bg-blue-100 text-blue-800',
  rotate_credential: 'bg-amber-100 text-amber-800',
  firewall: 'bg-teal-100 text-teal-800',
}

function Figure({ label, value }) {
  return (
    <div>
      <div className="font-medium text-gray-900">{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-gray-500">{label}</div>
    </div>
  )
}

export default function RecommendationsPanel({
  workOrder,
  loading,
  error,
  budget,
  onBudgetChange,
  appliedIds,
  onApply,
  onReset,
  onRetry,
}) {
  return (
    <aside className="w-full shrink-0 lg:w-[380px]">
      <div className="rounded border border-gray-300 bg-white">
        <div className="flex items-center justify-between border-b border-gray-200 px-4 py-2">
          <h2 className="font-medium">Recommendations</h2>
          <div className="flex items-center gap-2">
            <label htmlFor="budget" className="text-xs text-gray-500">
              Budget
            </label>
            <input
              id="budget"
              type="number"
              min="1"
              max="200"
              value={budget}
              onChange={(event) => onBudgetChange(Number(event.target.value))}
              className="w-16 rounded border border-gray-300 px-1.5 py-0.5 text-sm"
            />
          </div>
        </div>

        {loading && (
          <p className="px-4 py-6 text-sm text-gray-500">Scoring candidate actions…</p>
        )}

        {error && (
          <div className="px-4 py-4">
            <p className="text-sm text-red-700">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 rounded bg-red-600 px-3 py-1 text-sm text-white hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        )}

        {workOrder && !loading && (
          <>
            <div className="border-b border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-600">
              {workOrder.recommendations.length} actions · spends{' '}
              {workOrder.budget_spent}/{workOrder.budget} budget · chosen from{' '}
              {workOrder.candidates_considered} candidates
            </div>

            <ol className="divide-y divide-gray-200">
              {workOrder.recommendations.map((rec, i) => {
                const applied = appliedIds.has(rec.id)
                return (
                  <li key={rec.id} className={applied ? 'bg-green-50 px-4 py-3' : 'px-4 py-3'}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span
                          className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${
                            KIND_CLASS[rec.kind] ?? 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {KIND_LABEL[rec.kind] ?? rec.kind}
                        </span>
                        <span className="text-sm text-gray-900">
                          {i + 1}. {rec.action}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={applied}
                        onClick={() => onApply(rec)}
                        className={`shrink-0 rounded px-2.5 py-1 text-xs font-medium ${
                          applied
                            ? 'cursor-default bg-green-600 text-white'
                            : 'bg-gray-900 text-white hover:bg-gray-700'
                        }`}
                      >
                        {applied ? 'Applied' : 'Apply'}
                      </button>
                    </div>

                    <div className="mt-2 grid grid-cols-4 gap-2 text-xs">
                      <Figure label="Paths cut" value={rec.paths_cut.toLocaleString()} />
                      <Figure label="Cost" value={rec.cost} />
                      <Figure
                        label="Residual"
                        value={
                          rec.residual_shortest_path === null
                            ? 'none'
                            : `${rec.residual_shortest_path} hops`
                        }
                      />
                      <Figure label="Risk cut" value={rec.likelihood_removed?.toFixed(1) ?? '—'} />
                    </div>

                    {rec.paths_cut === 0 && (
                      <p className="mt-1.5 text-[11px] text-gray-500">
                        Cuts no path outright — it lowers the likelihood of paths that remain.
                      </p>
                    )}
                  </li>
                )
              })}
            </ol>

            {workOrder.recommendations.length === 0 && (
              <p className="px-4 py-6 text-sm text-gray-500">
                No action within this budget reduces attacker reach. Try raising it.
              </p>
            )}

            <div className="border-t border-gray-200 px-4 py-2">
              <p className="text-[11px] text-gray-500">{workOrder.recommendations[0]?.approx_bound}</p>
              {appliedIds.size > 0 && (
                <button
                  type="button"
                  onClick={onReset}
                  className="mt-2 rounded border border-gray-300 px-2.5 py-1 text-xs hover:bg-gray-50"
                >
                  Reset applied actions
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  )
}
