import { ArrowRight, Scale } from 'lucide-react'
import { useMemo, useState } from 'react'

import { PageHeader } from '@/components/common/PageHeader'
import {
  Badge,
  Button,
  EmptyState,
  FilterDropdown,
  SearchInput,
  SectionHeader,
  StatusBadge,
} from '@/components/common/ui'
import { MODEL } from '@/data/model'
import { PRIORITISATION_CONTRAST, SEVERITY_ORDER, VULNERABILITIES } from '@/data/vulnerabilities'
import { cn } from '@/lib/cn'
import { SEVERITY_CLASS } from '@/lib/format'
import { useAppState } from '@/state/appState'

function ContrastPanel() {
  const { navigate } = useAppState()
  const { bySeverity, byPathCut } = PRIORITISATION_CONTRAST

  const cards = [
    {
      eyebrow: 'CVSS priority',
      title: bySeverity.label,
      id: bySeverity.vulnId,
      cvss: bySeverity.cvss,
      paths: bySeverity.pathsCut,
      cost: bySeverity.cost,
      tone: 'crit' as const,
      note: 'Ranks first on severity alone. Requires a full plant maintenance window.',
    },
    {
      eyebrow: 'Path-cut priority',
      title: byPathCut.label,
      id: byPathCut.vulnId,
      cvss: byPathCut.cvss,
      paths: byPathCut.pathsCut,
      cost: byPathCut.cost,
      tone: 'safe' as const,
      note: 'Ranks 24th on severity. Cuts nearly three times as many paths at a third of the cost.',
    },
  ]

  return (
    <section className="panel p-5">
      <SectionHeader
        eyebrow="Why CVSS alone misranks the work"
        title="The same inventory, two different first actions"
        subtitle="Severity answers “how bad is this flaw”. It does not answer “how many routes to the process depend on it”."
        actions={
          <Button variant="secondary" onClick={() => navigate('methodology')}>
            Read the methodology
            <ArrowRight size={14} aria-hidden="true" />
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr] lg:items-center">
        {cards.map((card, i) => (
          <div key={card.id} className={cn(i === 1 ? 'lg:order-3' : '')}>
            <div
              className={cn(
                'rounded-xl border p-5',
                card.tone === 'crit'
                  ? 'border-crit/25 bg-crit/[0.05]'
                  : 'border-safe/25 bg-safe/[0.05]',
              )}
            >
              <p className={cn('eyebrow', card.tone === 'crit' ? 'text-crit' : 'text-safe')}>
                {card.eyebrow}
              </p>
              <p className="mt-2 text-sm font-semibold text-ink">{card.title}</p>
              <p className="mt-0.5 tabular text-xs text-ink-dim">{card.id}</p>

              <dl className="mt-4 grid grid-cols-3 gap-3">
                <div>
                  <dt className="text-[0.625rem] uppercase tracking-wider text-ink-dim">CVSS</dt>
                  <dd className="mt-1 text-xl font-semibold tabular text-ink">{card.cvss}</dd>
                </div>
                <div>
                  <dt className="text-[0.625rem] uppercase tracking-wider text-ink-dim">
                    Paths cut
                  </dt>
                  <dd
                    className={cn(
                      'mt-1 text-xl font-semibold tabular',
                      card.tone === 'crit' ? 'text-ink-muted' : 'text-safe',
                    )}
                  >
                    {card.paths}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.625rem] uppercase tracking-wider text-ink-dim">Cost</dt>
                  <dd className="mt-1 text-xl font-semibold tabular text-ink">{card.cost}u</dd>
                </div>
              </dl>

              <p className="mt-3 text-xs leading-relaxed text-ink-muted">{card.note}</p>
            </div>
          </div>
        ))}

        <div className="flex items-center justify-center lg:order-2">
          <span className="flex items-center gap-2 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-ink-dim">
            <Scale size={13} aria-hidden="true" />
            versus
          </span>
        </div>
      </div>

      <p className="mt-4 rounded-lg border border-line bg-surface-2/50 px-4 py-3 text-xs leading-relaxed text-ink-muted">
        Neither finding is ignored. MunicipalShield schedules the higher-severity flaw as well — it
        simply does not spend the first maintenance window on it when a cheaper control removes more
        of the attacker&apos;s options.
      </p>
    </section>
  )
}

export function Vulnerabilities() {
  const [query, setQuery] = useState('')
  const [severity, setSeverity] = useState('all')
  const [level, setLevel] = useState('all')
  const [reachable, setReachable] = useState('all')
  const [criticalPath, setCriticalPath] = useState('all')
  const [status, setStatus] = useState('all')

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return VULNERABILITIES.filter((v) => {
      if (severity !== 'all' && v.severity !== severity) return false
      if (level !== 'all' && String(v.level) !== level) return false
      if (reachable !== 'all' && String(v.reachable) !== reachable) return false
      if (criticalPath !== 'all' && String(v.onCriticalPath) !== criticalPath) return false
      if (status !== 'all' && v.status !== status) return false
      if (!q) return true
      return (
        v.id.toLowerCase().includes(q) ||
        v.assetName.toLowerCase().includes(q) ||
        v.title.toLowerCase().includes(q) ||
        v.recommendedAction.toLowerCase().includes(q)
      )
    }).sort(
      (a, b) => b.pathCount - a.pathCount || SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
    )
  }, [query, severity, level, reachable, criticalPath, status])

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Vulnerability Inventory"
        subtitle="All ingested findings, ordered by how many attack paths depend on them rather than by severity score."
        status={`${MODEL.totalFindings} findings ingested`}
        meta={`Showing ${rows.length} of ${VULNERABILITIES.length} findings that intersect reachable routes`}
      />

      <ContrastPanel />

      <section className="panel overflow-hidden">
        <div className="grid gap-3 border-b border-line p-4 lg:grid-cols-[minmax(220px,1fr)_repeat(5,minmax(0,150px))]">
          <SearchInput
            label="Search findings"
            value={query}
            onChange={setQuery}
            placeholder="Search ID, asset, finding…"
          />
          <FilterDropdown
            label="Severity"
            value={severity}
            onChange={setSeverity}
            options={[
              { value: 'all', label: 'All severity' },
              { value: 'Critical', label: 'Critical' },
              { value: 'High', label: 'High' },
              { value: 'Medium', label: 'Medium' },
              { value: 'Low', label: 'Low' },
            ]}
          />
          <FilterDropdown
            label="Purdue level"
            value={level}
            onChange={setLevel}
            options={[
              { value: 'all', label: 'All levels' },
              ...[0, 1, 2, 3, 4, 5].map((l) => ({ value: String(l), label: `Level ${l}` })),
            ]}
          />
          <FilterDropdown
            label="Reachable"
            value={reachable}
            onChange={setReachable}
            options={[
              { value: 'all', label: 'Any reachability' },
              { value: 'true', label: 'Reachable' },
              { value: 'false', label: 'Not reachable' },
            ]}
          />
          <FilterDropdown
            label="Critical path"
            value={criticalPath}
            onChange={setCriticalPath}
            options={[
              { value: 'all', label: 'Any path' },
              { value: 'true', label: 'On critical path' },
              { value: 'false', label: 'Off critical path' },
            ]}
          />
          <FilterDropdown
            label="Remediation status"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'Any status' },
              { value: 'Open', label: 'Open' },
              { value: 'Planned', label: 'Planned' },
              { value: 'In Progress', label: 'In Progress' },
              { value: 'Mitigated', label: 'Mitigated' },
            ]}
          />
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="No findings match those filters"
            body="Clear the search box or reset one of the dropdown filters to see results again."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[0.625rem] uppercase tracking-wider text-ink-dim">
                  <th scope="col" className="px-4 py-3 font-semibold">ID</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Asset</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Severity</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">CVSS</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Exploitability</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Reachable</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Critical path</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Paths</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Recommended action</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => (
                  <tr key={v.id} className="border-b border-line/60 transition last:border-0 hover:bg-surface-2/50">
                    <th scope="row" className="px-4 py-3 text-left font-mono text-xs font-normal text-ink-muted">
                      {v.id}
                    </th>
                    <td className="px-4 py-3">
                      <span className="text-ink">{v.assetName}</span>
                      <span className="mt-0.5 block text-xs text-ink-dim">{v.title}</span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={SEVERITY_CLASS[v.severity]}>{v.severity}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right tabular text-ink">{v.cvss.toFixed(1)}</td>
                    <td className="px-4 py-3 text-xs text-ink-muted">{v.exploitability}</td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={v.reachable ? 'critical' : 'safe'}>
                        {v.reachable ? 'Yes' : 'No'}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={v.onCriticalPath ? 'warn' : 'neutral'}>
                        {v.onCriticalPath ? 'Yes' : 'No'}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-right tabular font-semibold text-accent">
                      {v.pathCount}
                    </td>
                    <td className="max-w-[260px] px-4 py-3 text-xs text-ink-muted">
                      {v.recommendedAction}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        tone={
                          v.status === 'Mitigated'
                            ? 'safe'
                            : v.status === 'In Progress'
                              ? 'info'
                              : v.status === 'Planned'
                                ? 'warn'
                                : 'neutral'
                        }
                      >
                        {v.status}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="border-t border-line px-4 py-3 text-xs text-ink-dim">
          {MODEL.totalFindings} findings ingested · showing {rows.length}. The remaining findings sit
          on assets with no attacker-reachable route under the current entry-point selection.
        </p>
      </section>
    </div>
  )
}
