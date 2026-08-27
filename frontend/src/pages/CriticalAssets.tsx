import { ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Drawer } from '@/components/common/Drawer'
import { PageHeader } from '@/components/common/PageHeader'
import {
  Badge,
  Button,
  EmptyState,
  FilterDropdown,
  ProgressBar,
  SearchInput,
  SectionHeader,
  StatusBadge,
} from '@/components/common/ui'
import { ASSETS } from '@/data/assets'
import { ENTRY_POINT_BY_ID } from '@/data/entryPoints'
import { HARDENING_ACTIONS } from '@/data/hardeningActions'
import { MODEL } from '@/data/model'
import { cn } from '@/lib/cn'
import { CRITICALITY_CLASS, CRITICALITY_LABEL } from '@/lib/format'
import { useAppState } from '@/state/appState'
import type { Asset } from '@/types'

function ExposureBars({ assets, reachableIds }: { assets: Asset[]; reachableIds: string[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {assets.map((asset) => {
        const inScope = reachableIds.includes(asset.id) || asset.criticality !== 'safety-critical'
        return (
          <li key={asset.id}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="truncate text-xs text-ink-muted">{asset.name}</span>
              <span className="shrink-0 tabular text-xs text-ink-dim">
                {inScope ? asset.exposure : 0}
              </span>
            </div>
            <ProgressBar
              value={inScope ? asset.exposure : 0}
              tone={
                asset.criticality === 'safety-critical'
                  ? 'crit'
                  : asset.criticality === 'high'
                    ? 'warn'
                    : 'accent'
              }
              label={`${asset.name} exposure index`}
            />
          </li>
        )
      })}
    </ul>
  )
}

export function CriticalAssets() {
  const { surface, navigate } = useAppState()
  const [query, setQuery] = useState('')
  const [criticality, setCriticality] = useState('all')
  const [selected, setSelected] = useState<Asset | null>(null)

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ASSETS.filter((asset) => {
      if (criticality !== 'all' && asset.criticality !== criticality) return false
      if (!q) return true
      return (
        asset.name.toLowerCase().includes(q) ||
        asset.type.toLowerCase().includes(q) ||
        asset.zone.toLowerCase().includes(q)
      )
    })
  }, [query, criticality])

  const isReachable = (asset: Asset) =>
    asset.criticality === 'safety-critical'
      ? surface.criticalReachableIds.includes(asset.id)
      : surface.reachableNodeIds.has(asset.id)

  const criticalRows = ASSETS.filter((a) => a.criticality === 'safety-critical')
  const action = selected
    ? HARDENING_ACTIONS.find((a) => a.criticalDerisked.includes(selected.id))
    : undefined

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Critical Assets"
        subtitle="Safety-critical systems and physical processes exposed by the current attack surface."
        status={`${surface.criticalReachable} of ${MODEL.totalCritical} safety-critical assets reachable`}
        meta={`${ASSETS.length} of ${MODEL.totalAssets} modelled assets sit on reachable routes`}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <section className="panel overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
            <SearchInput
              label="Search assets"
              value={query}
              onChange={setQuery}
              placeholder="Search asset, type or zone…"
              className="min-w-[220px] flex-1"
            />
            <div className="w-48">
              <FilterDropdown
                label="Filter by criticality"
                value={criticality}
                onChange={setCriticality}
                options={[
                  { value: 'all', label: 'All criticality' },
                  { value: 'safety-critical', label: 'Safety-critical' },
                  { value: 'high', label: 'High' },
                  { value: 'moderate', label: 'Moderate' },
                ]}
              />
            </div>
          </div>

          {rows.length === 0 ? (
            <EmptyState
              title="No assets match those filters"
              body="Try clearing the search box or widening the criticality filter."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-[0.625rem] uppercase tracking-wider text-ink-dim">
                    <th scope="col" className="px-4 py-3 font-semibold">Asset</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Type</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Level</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Criticality</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Reachable</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Paths</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Exposure</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Recommended control</th>
                    <th scope="col" className="px-4 py-3"><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((asset) => {
                    const reachable = isReachable(asset)
                    return (
                      <tr
                        key={asset.id}
                        tabIndex={0}
                        onClick={() => setSelected(asset)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') setSelected(asset)
                        }}
                        className="cursor-pointer border-b border-line/60 transition last:border-0 hover:bg-surface-2/60"
                      >
                        <th scope="row" className="px-4 py-3 text-left font-medium text-ink">
                          {asset.name}
                        </th>
                        <td className="px-4 py-3 text-ink-muted">{asset.type}</td>
                        <td className="px-4 py-3 tabular text-ink-muted">L{asset.level}</td>
                        <td className="px-4 py-3">
                          <Badge className={CRITICALITY_CLASS[asset.criticality]}>
                            {CRITICALITY_LABEL[asset.criticality]}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge tone={reachable ? 'critical' : 'safe'}>
                            {reachable ? 'Yes' : 'No'}
                          </StatusBadge>
                        </td>
                        <td className="px-4 py-3 text-right tabular text-ink">
                          {reachable ? asset.attackPaths : 0}
                        </td>
                        <td className="w-32 px-4 py-3">
                          <ProgressBar
                            value={reachable ? asset.exposure : 0}
                            tone={asset.criticality === 'safety-critical' ? 'crit' : 'warn'}
                            label={`${asset.name} exposure`}
                          />
                        </td>
                        <td className="max-w-[220px] px-4 py-3 text-xs text-ink-muted">
                          {asset.recommendedControl}
                        </td>
                        <td className="px-4 py-3 text-ink-dim">
                          <ChevronRight size={15} aria-hidden="true" />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-6">
          <section className="panel p-5">
            <SectionHeader title="Exposure index" subtitle="Weighted by criticality and path count." />
            <ExposureBars assets={ASSETS} reachableIds={surface.criticalReachableIds} />
          </section>

          <section className="panel p-5">
            <SectionHeader title="Safety-critical roll-up" />
            <ul className="flex flex-col gap-2.5">
              {criticalRows.map((asset) => {
                const reachable = surface.criticalReachableIds.includes(asset.id)
                return (
                  <li
                    key={asset.id}
                    className={cn(
                      'flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5',
                      reachable ? 'border-crit/30 bg-crit/[0.06]' : 'border-safe/30 bg-safe/[0.06]',
                    )}
                  >
                    <span className="min-w-0 truncate text-sm text-ink">{asset.name}</span>
                    <StatusBadge tone={reachable ? 'critical' : 'safe'}>
                      {reachable ? 'Exposed' : 'Out of reach'}
                    </StatusBadge>
                  </li>
                )
              })}
            </ul>
          </section>
        </aside>
      </div>

      {selected && (
        <Drawer
          open
          onClose={() => setSelected(null)}
          title={selected.name}
          eyebrow={CRITICALITY_LABEL[selected.criticality]}
        >
          <div className="flex flex-wrap gap-2">
            <Badge className={CRITICALITY_CLASS[selected.criticality]}>
              {CRITICALITY_LABEL[selected.criticality]}
            </Badge>
            <Badge>Purdue level {selected.level}</Badge>
            <StatusBadge tone={isReachable(selected) ? 'critical' : 'safe'}>
              {isReachable(selected) ? 'Attacker reachable' : 'Not reachable'}
            </StatusBadge>
          </div>

          <p className="mt-3 text-sm text-ink-muted">
            {selected.type} · {selected.zone}
          </p>

          <div className="mt-5">
            <div className="mb-1.5 flex items-baseline justify-between">
              <p className="eyebrow text-ink-dim">Exposure index</p>
              <p className="tabular text-sm font-semibold text-crit">{selected.exposure}/100</p>
            </div>
            <ProgressBar value={selected.exposure} tone="crit" label="Exposure index" />
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3">
            {[
              { label: 'Incoming attack paths', value: String(selected.attackPaths) },
              {
                label: 'Shortest attacker route',
                value: selected.shortestHops != null ? `${selected.shortestHops} hops` : '—',
              },
              { label: 'Open findings', value: String(selected.findings) },
              { label: 'Entry points reaching it', value: String(selected.reachedFrom.length) },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-line bg-surface-2/60 p-3.5">
                <dt className="text-[0.625rem] uppercase tracking-wider text-ink-dim">
                  {item.label}
                </dt>
                <dd className="mt-1 text-lg font-semibold tabular text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-4 rounded-xl border border-line bg-surface-2/60 p-4">
            <p className="eyebrow mb-2 text-ink-dim">Primary exposure</p>
            <p className="text-sm text-ink">{selected.primaryExposure}</p>
          </div>

          <div className="mt-4">
            <p className="eyebrow mb-2 text-ink-dim">Reached from</p>
            <ul className="flex flex-wrap gap-1.5">
              {selected.reachedFrom.map((id) => (
                <li key={id}>
                  <Badge
                    className={
                      surface.selectedCount > 0 &&
                      ENTRY_POINT_BY_ID[id] &&
                      surface.reachableNodeIds.has(ENTRY_POINT_BY_ID[id].nodeId)
                        ? 'border-crit/40 bg-crit/10 text-crit'
                        : undefined
                    }
                  >
                    {ENTRY_POINT_BY_ID[id]?.short ?? id}
                  </Badge>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-4 rounded-xl border border-accent/25 bg-accent/[0.06] p-4">
            <p className="eyebrow mb-2 text-accent">Recommended control</p>
            <p className="text-sm leading-relaxed text-ink">{selected.recommendedControl}</p>
          </div>

          {action && (
            <Button
              variant="secondary"
              className="mt-4 w-full"
              onClick={() => {
                setSelected(null)
                navigate('hardening', { focusAction: action.id })
              }}
            >
              This asset is de-risked by action “{action.title}”
            </Button>
          )}
        </Drawer>
      )}
    </div>
  )
}
