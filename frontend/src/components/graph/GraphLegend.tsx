import { EDGE_KIND_META, GRAPH_EDGES } from '@/data/graph'
import { cn } from '@/lib/cn'
import type { EdgeKind } from '@/types'

const KINDS = Object.keys(EDGE_KIND_META) as EdgeKind[]

export function GraphLegend({
  hidden,
  onToggle,
}: {
  hidden: Set<EdgeKind>
  onToggle: (kind: EdgeKind) => void
}) {
  return (
    <ul className="flex flex-wrap items-center gap-2">
      {KINDS.map((kind) => {
        const meta = EDGE_KIND_META[kind]
        const isHidden = hidden.has(kind)
        const count = GRAPH_EDGES.filter((e) => e.kind === kind).length
        return (
          <li key={kind}>
            <button
              type="button"
              onClick={() => onToggle(kind)}
              aria-pressed={!isHidden}
              className={cn(
                'flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[0.6875rem] font-medium transition-all',
                isHidden
                  ? 'border-line bg-transparent text-ink-dim opacity-55'
                  : 'border-line-strong bg-surface-2 text-ink-muted hover:border-accent/40',
              )}
            >
              <span
                aria-hidden="true"
                className="h-0.5 w-5 rounded-full"
                style={{
                  backgroundColor: meta.color,
                  opacity: isHidden ? 0.4 : 1,
                }}
              />
              {meta.label}
              <span className="tabular text-ink-dim">{count}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
