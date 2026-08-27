import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const ACTION_KINDS = [
  { value: 'patch', label: 'Patch a CVE' },
  { value: 'firewall', label: 'Add firewall rule' },
  { value: 'rotate_credential', label: 'Rotate credential' },
]

// Stable identity so the memos below actually memoize while the topology
// is still loading, instead of recomputing on every render.
const NO_NODES = []

const YOURS = '#6366f1'
const BEST = '#dc2626'

/** Hosts the chosen action kind can actually apply to. */
function eligibleNodes(nodes, kind) {
  if (kind === 'patch') {
    return nodes.filter((node) => node.services.some((service) => service.cve))
  }
  if (kind === 'rotate_credential') {
    return nodes.filter((node) => node.credentials_shared_with.length > 0)
  }
  // A firewall rule protects a host from inbound traffic, so anything with an
  // upstream zone qualifies — everything except the outermost zone.
  return nodes.filter((node) => node.zone !== 'it')
}

export default function WhatIfPanel({ topology, budget, onSubmit, result, loading, error }) {
  const [kind, setKind] = useState('patch')
  const [node, setNode] = useState('')
  const [cve, setCve] = useState('')

  const nodes = topology?.nodes ?? NO_NODES
  const candidates = useMemo(() => eligibleNodes(nodes, kind), [nodes, kind])

  const selected = node || candidates[0]?.id || ''
  const cveOptions = useMemo(() => {
    if (kind !== 'patch') return []
    const target = nodes.find((n) => n.id === selected)
    return target ? target.services.filter((s) => s.cve).map((s) => s.cve) : []
  }, [kind, nodes, selected])

  const chartData = useMemo(() => {
    if (!result?.proposed) return []
    const rows = [
      { name: 'Your action', pathsCut: result.proposed.paths_cut, fill: YOURS },
    ]
    if (result.recommended) {
      rows.push({
        name: 'Recommended',
        pathsCut: result.recommended.paths_cut,
        fill: BEST,
      })
    }
    return rows
  }, [result])

  const handleSubmit = (event) => {
    event.preventDefault()
    const spec = { kind, node: selected }
    if (kind === 'patch' && cve) spec.cve = cve
    onSubmit(spec)
  }

  return (
    <section className="mt-4 rounded border border-gray-300 bg-white">
      <div className="border-b border-gray-200 px-4 py-2">
        <h2 className="font-medium">What-If</h2>
        <p className="text-xs text-gray-500">
          Score an action of your choosing against the tool&apos;s top pick.
        </p>
      </div>

      <div className="grid gap-4 p-4 lg:grid-cols-2">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="wi-kind" className="block text-xs font-medium text-gray-600">
              Action type
            </label>
            <select
              id="wi-kind"
              value={kind}
              onChange={(event) => {
                setKind(event.target.value)
                setNode('')
                setCve('')
              }}
              className="mt-1 w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
            >
              {ACTION_KINDS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="wi-node" className="block text-xs font-medium text-gray-600">
              Host {candidates.length === 0 && '(none eligible)'}
            </label>
            <select
              id="wi-node"
              value={selected}
              disabled={candidates.length === 0}
              onChange={(event) => {
                setNode(event.target.value)
                setCve('')
              }}
              className="mt-1 w-full rounded border border-gray-300 px-2 py-1.5 text-sm disabled:bg-gray-100"
            >
              {candidates.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.id} ({option.zone})
                </option>
              ))}
            </select>
          </div>

          {kind === 'patch' && (
            <div>
              <label htmlFor="wi-cve" className="block text-xs font-medium text-gray-600">
                CVE
              </label>
              <select
                id="wi-cve"
                value={cve}
                onChange={(event) => setCve(event.target.value)}
                className="mt-1 w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
              >
                <option value="">Highest impact on this host</option>
                {cveOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || candidates.length === 0}
            className="w-full rounded bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-700 disabled:opacity-50"
          >
            {loading ? 'Scoring…' : `Score against budget ${budget}`}
          </button>

          {error && <p className="text-sm text-red-700">{error}</p>}
        </form>

        <div>
          {!result && !error && (
            <p className="pt-8 text-center text-sm text-gray-500">
              Pick an action and score it to see the comparison.
            </p>
          )}

          {result?.proposed && (
            <>
              <div className="h-[190px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 18, right: 8, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip
                      formatter={(value) => [value.toLocaleString(), 'Paths cut']}
                      cursor={{ fill: '#f3f4f6' }}
                    />
                    <Bar dataKey="pathsCut" radius={[3, 3, 0, 0]}>
                      <LabelList
                        dataKey="pathsCut"
                        position="top"
                        style={{ fontSize: 11, fill: '#374151' }}
                      />
                      {chartData.map((row) => (
                        <Cell key={row.name} fill={row.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <dl className="mt-2 space-y-1 text-xs text-gray-600">
                <div>
                  <span className="inline-block h-2 w-2 rounded-sm" style={{ background: YOURS }} />{' '}
                  {result.proposed.action} — cost {result.proposed.cost}, risk removed{' '}
                  {result.proposed.likelihood_removed.toFixed(1)}
                </div>
                {result.recommended && (
                  <div>
                    <span className="inline-block h-2 w-2 rounded-sm" style={{ background: BEST }} />{' '}
                    {result.recommended.action} — cost {result.recommended.cost}, risk removed{' '}
                    {result.recommended.likelihood_removed.toFixed(1)}
                  </div>
                )}
              </dl>

              {result.comparison?.matches_recommendation && (
                <p className="mt-2 rounded bg-green-50 px-2 py-1 text-xs text-green-800">
                  That is exactly what the tool would recommend.
                </p>
              )}

              {result.proposed.paths_cut === 0 && (
                <p className="mt-2 text-xs text-gray-500">
                  This action cuts no complete path — patching lowers path likelihood but
                  leaves network reachability intact. Compare risk removed instead.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
