import { ArrowDown, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'

import { PageHeader } from '@/components/common/PageHeader'
import {
  Badge,
  EmptyState,
  FilterDropdown,
  SectionHeader,
  StatusBadge,
} from '@/components/common/ui'
import { ATTACK_PATHS, chokepointRanking } from '@/data/attackPaths'
import { ENTRY_POINT_BY_ID } from '@/data/entryPoints'
import { EDGE_KIND_META, NODE_BY_ID } from '@/data/graph'
import { MODEL } from '@/data/model'
import { cn } from '@/lib/cn'
import { EDGE_KIND_CLASS } from '@/lib/format'
import { useAppState } from '@/state/appState'
import type { AttackPath } from '@/types'

type SortKey = 'risk' | 'shortest' | 'critical' | 'shared'

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'risk', label: 'Highest risk' },
  { value: 'shortest', label: 'Shortest path' },
  { value: 'critical', label: 'Most critical assets' },
  { value: 'shared', label: 'Most shared transition' },
]

function PathCard({
  path,
  sharedEdgeId,
  sharedCount,
}: {
  path: AttackPath
  sharedEdgeId: string | null
  sharedCount: number
}) {
  const entry = ENTRY_POINT_BY_ID[path.entryPointId]
  const usesChokepoint = sharedEdgeId ? path.transitions.includes(sharedEdgeId) : false

  return (
    <article className="panel p-5 transition-colors hover:border-line-strong">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow text-accent">Path #{String(path.index).padStart(3, '0')}</p>
          <p className="mt-1 text-sm text-ink-muted">
            Entry point: <span className="text-ink">{entry?.label ?? path.entryPointId}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge tone={path.risk >= 90 ? 'critical' : path.risk >= 75 ? 'warn' : 'neutral'}>
            Risk {path.risk}
          </StatusBadge>
          <Badge>{path.hopCount} hops</Badge>
          <Badge>Exposure {path.exposure.toFixed(1)}</Badge>
          {path.criticalAssets.length > 0 && (
            <Badge className="border-crit/40 bg-crit/10 text-crit">
              {path.criticalAssets.length} critical
            </Badge>
          )}
        </div>
      </div>

      <ol className="flex flex-col">
        {path.hops.map((hop, i) => {
          const isLast = i === path.hops.length - 1
          const critical = path.criticalAssets.includes(hop.nodeId)
          return (
            <li key={`${path.id}-${hop.nodeId}-${i}`}>
              {hop.via && (
                <div className="flex items-center gap-2 py-1 pl-3">
                  <ArrowDown size={12} className="shrink-0 text-ink-dim" aria-hidden="true" />
                  <span className={cn('text-[0.6875rem] font-medium', EDGE_KIND_CLASS[hop.via])}>
                    {EDGE_KIND_META[hop.via].label.toLowerCase()}
                  </span>
                  <span className="truncate text-[0.6875rem] text-ink-dim">{hop.viaLabel}</span>
                </div>
              )}
              <div
                className={cn(
                  'flex items-center gap-2.5 rounded-lg border px-3 py-2',
                  critical
                    ? 'border-crit/35 bg-crit/[0.07]'
                    : isLast
                      ? 'border-warn/30 bg-warn/[0.05]'
                      : 'border-line bg-surface-2/50',
                )}
              >
                <span className="tabular text-[0.625rem] text-ink-dim">
                  L{NODE_BY_ID[hop.nodeId]?.level ?? '—'}
                </span>
                <span className={cn('text-sm', critical ? 'font-semibold text-crit' : 'text-ink')}>
                  {hop.label}
                </span>
              </div>
            </li>
          )
        })}
      </ol>

      {usesChokepoint && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-warn/30 bg-warn/[0.06] px-3 py-2.5">
          <TriangleAlert size={14} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-ink-muted">
            <span className="eyebrow mr-1.5 text-warn">Shared chokepoint</span>
            This path crosses a transition that appears in {sharedCount} attack paths.
          </p>
        </div>
      )}
    </article>
  )
}

export function AttackPaths() {
  const { entryPointIds, surface } = useAppState()
  const [sort, setSort] = useState<SortKey>('risk')
  const [entryFilter, setEntryFilter] = useState('all')

  const chokepoints = useMemo(() => chokepointRanking(ATTACK_PATHS), [])
  const topChokepoint = chokepoints[0] ?? null

  const paths = useMemo(() => {
    const inScope = ATTACK_PATHS.filter(
      (path) =>
        entryPointIds.includes(path.entryPointId) &&
        (entryFilter === 'all' || path.entryPointId === entryFilter),
    )

    const sorted = [...inScope]
    switch (sort) {
      case 'shortest':
        sorted.sort((a, b) => a.hopCount - b.hopCount || b.risk - a.risk)
        break
      case 'critical':
        sorted.sort(
          (a, b) => b.criticalAssets.length - a.criticalAssets.length || b.risk - a.risk,
        )
        break
      case 'shared':
        sorted.sort((a, b) => {
          const score = (p: AttackPath) =>
            Math.max(...p.transitions.map((id) => chokepoints.find((c) => c.edgeId === id)?.modelCount ?? 0), 0)
          return score(b) - score(a)
        })
        break
      default:
        sorted.sort((a, b) => b.risk - a.risk)
    }
    return sorted
  }, [entryPointIds, entryFilter, sort, chokepoints])

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Attack Paths"
        subtitle="Enumerated attacker routes from a foothold to a safety-critical asset. Each transition is a concrete move, not a theoretical adjacency."
        status={`${surface.paths} reachable paths in scope`}
        meta={`Showing ${paths.length} representative paths of ${MODEL.baselinePaths} enumerated`}
      />

      <section className="panel p-5">
        <SectionHeader
          eyebrow="Shared chokepoints"
          title="Transitions that carry the most attacker traffic"
          subtitle="Removing a single shared transition truncates every path that depends on it — this is what the ranking optimises for."
        />
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {chokepoints.slice(0, 6).map((c) => (
            <li
              key={c.edgeId}
              className={cn(
                'rounded-xl border px-4 py-3.5',
                c.modelCount >= 40 ? 'border-warn/30 bg-warn/[0.05]' : 'border-line bg-surface-2/40',
              )}
            >
              <p className="text-sm font-medium text-ink">
                {NODE_BY_ID[c.edge.from]?.label} → {NODE_BY_ID[c.edge.to]?.label}
              </p>
              <p className="mt-1.5 tabular text-xs text-ink-dim">
                <span className={c.modelCount >= 40 ? 'font-semibold text-warn' : 'text-ink-muted'}>
                  {c.modelCount}
                </span>{' '}
                dependent paths · {EDGE_KIND_META[c.edge.kind].label}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-52">
          <FilterDropdown
            label="Sort paths"
            value={sort}
            onChange={(value) => setSort(value as SortKey)}
            options={SORTS}
          />
        </div>
        <div className="w-56">
          <FilterDropdown
            label="Filter by entry point"
            value={entryFilter}
            onChange={setEntryFilter}
            options={[
              { value: 'all', label: 'All entry points in scope' },
              ...entryPointIds.map((id) => ({
                value: id,
                label: ENTRY_POINT_BY_ID[id]?.label ?? id,
              })),
            ]}
          />
        </div>
        <p className="tabular text-xs text-ink-dim">
          {paths.length} {paths.length === 1 ? 'path' : 'paths'} listed
        </p>
      </div>

      {paths.length === 0 ? (
        <div className="panel">
          <EmptyState
            title="No attack paths in scope"
            body="Select at least one attacker entry point in the sidebar, or widen the entry-point filter above."
          />
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {paths.map((path) => (
            <PathCard
              key={path.id}
              path={path}
              sharedEdgeId={topChokepoint?.edgeId ?? null}
              sharedCount={topChokepoint?.modelCount ?? 0}
            />
          ))}
        </div>
      )}
    </div>
  )
}
