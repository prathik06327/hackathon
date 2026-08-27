import { ATTACK_EDGE_COLOR, TARGET_STYLE, ZONE_STYLE } from './graphStyle'

function Stat({ label, value, tone = 'default' }) {
  const valueTone = tone === 'alert' ? 'text-red-700' : 'text-gray-900'
  return (
    <div className="px-4 py-2">
      <div className={`text-xl font-semibold ${valueTone}`}>{value}</div>
      <div className="text-xs uppercase tracking-wide text-gray-500">{label}</div>
    </div>
  )
}

export default function SummaryBar({
  summary,
  nodeCount,
  edgeCount,
  eliminated = 0,
  originalPaths = 0,
}) {
  const {
    total_paths: totalPaths,
    reachable_targets: reachable,
    total_targets: totalTargets,
    shortest_path_length: shortest,
    max_likelihood: maxLikelihood,
    truncated,
  } = summary

  return (
    <div className="mb-4">
      <div className="rounded border border-gray-300 bg-white">
        {eliminated > 0 ? (
          <div className="border-b border-gray-200 bg-green-50 px-4 py-2 text-sm font-medium text-green-900">
            {eliminated.toLocaleString()} of {originalPaths.toLocaleString()} original paths
            eliminated
            <span className="ml-2 font-normal text-green-800">
              — {(originalPaths - eliminated).toLocaleString()} still reachable
            </span>
          </div>
        ) : (
          <div className="border-b border-gray-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-900">
            {totalPaths.toLocaleString()} attacker-reachable path
            {totalPaths === 1 ? '' : 's'} to {reachable} target
            {reachable === 1 ? '' : 's'}
            {totalTargets !== reachable && ` (of ${totalTargets})`}
          </div>
        )}

        <div className="flex flex-wrap divide-x divide-gray-200">
          <Stat label="Hosts" value={nodeCount} />
          <Stat label="Transitions" value={edgeCount} />
          <Stat label="Paths" value={totalPaths.toLocaleString()} />
          <Stat
            label="Targets reached"
            value={`${reachable}/${totalTargets}`}
            tone={reachable > 0 ? 'alert' : 'default'}
          />
          <Stat label="Shortest path" value={shortest === null ? '—' : `${shortest} hops`} />
          <Stat
            label="Likeliest path"
            value={maxLikelihood ? `${(maxLikelihood * 100).toFixed(1)}%` : '—'}
            tone="alert"
          />
        </div>
      </div>

      {truncated && (
        <p className="mt-2 text-xs text-amber-700">
          Path enumeration hit its cap — results are the shortest paths found, not the
          complete set. Summary counts are a lower bound.
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-gray-600">
        {Object.entries(ZONE_STYLE).map(([zone, style]) => (
          <span key={zone} className="flex items-center gap-1.5">
            <span
              className="inline-block h-3 w-3 rounded-sm border"
              style={{ background: style.background, borderColor: style.border }}
            />
            {style.label}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-3 w-3 rotate-45 border"
            style={{ background: TARGET_STYLE.background, borderColor: TARGET_STYLE.border }}
          />
          Target
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-0.5 w-6"
            style={{ background: ATTACK_EDGE_COLOR }}
          />
          On an attack path (thicker = likelier)
        </span>
      </div>
    </div>
  )
}
