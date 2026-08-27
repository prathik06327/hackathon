import { useCallback, useEffect, useMemo, useState } from 'react'
import AttackGraph from './AttackGraph'
import RecommendationsPanel from './RecommendationsPanel'
import SummaryBar from './SummaryBar'
import TopologySource from './TopologySource'
import WhatIfPanel from './WhatIfPanel'
import {
  BASE_URL,
  analyzeTopology,
  downloadWorkOrder,
  fetchRecommendations,
  fetchSyntheticTopology,
  fetchWhatIf,
  uploadTopology,
} from './api'
import { livePaths } from './graphStyle'

// Stable identity, so the memo below actually memoizes while data is loading
// instead of re-filtering every path on every render.
const NO_PATHS = []

function App() {
  const [scale, setScale] = useState('medium')
  const [budget, setBudget] = useState(12)

  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  const [workOrder, setWorkOrder] = useState(null)
  const [recError, setRecError] = useState(null)
  const [recLoading, setRecLoading] = useState(false)

  // Applied actions live only in the browser: the backend keeps returning
  // the original graph, and the canvas shows what the work order would do.
  const [appliedIds, setAppliedIds] = useState(() => new Set())
  const [removedEdges, setRemovedEdges] = useState(() => new Set())
  const [weakenedEdges, setWeakenedEdges] = useState(() => new Set())

  const [whatIf, setWhatIf] = useState(null)
  const [whatIfError, setWhatIfError] = useState(null)
  const [whatIfLoading, setWhatIfLoading] = useState(false)

  // Where the current topology came from. An uploaded scan replaces the
  // synthetic one entirely, so every downstream call works off `data.topology`
  // rather than the scale.
  const [source, setSource] = useState({ kind: 'synthetic' })
  const [uploadError, setUploadError] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [exporting, setExporting] = useState(false)

  const resetDerivedState = useCallback(() => {
    setAppliedIds(new Set())
    setRemovedEdges(new Set())
    setWeakenedEdges(new Set())
    setWhatIf(null)
    setWhatIfError(null)
  }, [])

  const analyseTopology = useCallback(
    async (topology) => {
      setLoading(true)
      setError(null)
      resetDerivedState()
      try {
        const analysis = await analyzeTopology(topology)
        setData({ topology, analysis })
        return true
      } catch (err) {
        setError(err.message)
        setData(null)
        return false
      } finally {
        setLoading(false)
      }
    },
    [resetDerivedState],
  )

  const loadTopology = useCallback(
    async (nextScale) => {
      setLoading(true)
      setError(null)
      setUploadError(null)
      resetDerivedState()
      try {
        const topology = await fetchSyntheticTopology(nextScale)
        const analysis = await analyzeTopology(topology)
        setData({ topology, analysis })
      } catch (err) {
        setError(err.message)
        setData(null)
      } finally {
        setLoading(false)
      }
    },
    [resetDerivedState],
  )

  const handleUpload = useCallback(
    async (file) => {
      setUploading(true)
      setUploadError(null)
      try {
        const topology = await uploadTopology(file)
        // Switch the view over only once the file actually parsed, so a bad
        // upload leaves the current analysis on screen instead of a blank page.
        setSource({
          kind: 'upload',
          name: file.name,
          nodeCount: topology.nodes.length,
          inferred: Boolean(topology.inferred),
        })
        await analyseTopology(topology)
      } catch (err) {
        setUploadError(err.message)
      } finally {
        setUploading(false)
      }
    },
    [analyseTopology],
  )

  const handleSourceReset = useCallback(() => {
    setSource({ kind: 'synthetic' })
    setUploadError(null)
    loadTopology(scale)
  }, [loadTopology, scale])

  const handleExport = useCallback(async () => {
    if (!data?.topology) return
    setExporting(true)
    setUploadError(null)
    try {
      const label = source.kind === 'upload' ? 'imported' : scale
      await downloadWorkOrder(data.topology, budget, `work-order-${label}.pdf`)
    } catch (err) {
      setUploadError(err.message)
    } finally {
      setExporting(false)
    }
  }, [data, budget, scale, source])

  const loadRecommendations = useCallback(async (topology, nextBudget) => {
    setRecLoading(true)
    setRecError(null)
    try {
      setWorkOrder(await fetchRecommendations(topology, nextBudget))
    } catch (err) {
      setRecError(err.message)
      setWorkOrder(null)
    } finally {
      setRecLoading(false)
    }
  }, [])

  useEffect(() => {
    if (source.kind === 'synthetic') loadTopology(scale)
  }, [loadTopology, scale, source.kind])

  useEffect(() => {
    if (data?.topology) loadRecommendations(data.topology, budget)
  }, [data, budget, loadRecommendations])

  const handleWhatIf = useCallback(
    async (spec) => {
      if (!data?.topology) return
      setWhatIfLoading(true)
      setWhatIfError(null)
      try {
        setWhatIf(await fetchWhatIf(data.topology, spec, budget))
      } catch (err) {
        setWhatIfError(err.message)
        setWhatIf(null)
      } finally {
        setWhatIfLoading(false)
      }
    },
    [data, budget],
  )

  const handleApply = useCallback((rec) => {
    setAppliedIds((prev) => new Set(prev).add(rec.id))
    // Only edges the backend actually deleted may be faded out. Patching
    // typically leaves the edge in place with a weaker exploit, so those are
    // dimmed instead — removing them would overstate what the fix achieves.
    setRemovedEdges((prev) => {
      const next = new Set(prev)
      for (const [from, to] of rec.removed_edges) next.add(`${from}->${to}`)
      return next
    })
    setWeakenedEdges((prev) => {
      const next = new Set(prev)
      for (const [from, to] of rec.downweighted_edges) next.add(`${from}->${to}`)
      return next
    })
  }, [])

  const handleReset = useCallback(() => {
    setAppliedIds(new Set())
    setRemovedEdges(new Set())
    setWeakenedEdges(new Set())
  }, [])

  const allPaths = data?.analysis.paths ?? NO_PATHS
  const surviving = useMemo(
    () => livePaths(allPaths, removedEdges),
    [allPaths, removedEdges],
  )
  const eliminated = allPaths.length - surviving.length

  return (
    <div className="min-h-screen bg-gray-50 p-6 text-gray-900">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Attack Path Prioritization</h1>
          <p className="text-sm text-gray-500">
            API: {BASE_URL}
            {source.kind === 'upload' && ' · analysing uploaded scan'}
          </p>
        </div>

        <TopologySource
          scale={scale}
          onScaleChange={setScale}
          onUpload={handleUpload}
          onReset={handleSourceReset}
          source={source}
          busy={loading || uploading}
          error={uploadError}
          onExport={handleExport}
          exporting={exporting}
        />
      </header>

      {loading && <p className="text-gray-500">Loading topology and computing attack paths…</p>}

      {error && (
        <div className="rounded border border-red-300 bg-red-50 p-4">
          <p className="font-medium text-red-800">Failed to load</p>
          <p className="mt-1 text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={() =>
              source.kind === 'upload' ? handleSourceReset() : loadTopology(scale)
            }
            className="mt-3 rounded bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      )}

      {data && !loading && (
        <>
          <SummaryBar
            summary={data.analysis.summary}
            nodeCount={data.topology.nodes.length}
            edgeCount={data.analysis.edges.length}
            eliminated={eliminated}
            originalPaths={allPaths.length}
          />

          <div className="flex flex-col gap-4 lg:flex-row">
            <div className="min-w-0 flex-1">
              <AttackGraph
                nodes={data.topology.nodes}
                edges={data.analysis.edges}
                paths={surviving}
                removedEdges={removedEdges}
                weakenedEdges={weakenedEdges}
              />
            </div>

            <RecommendationsPanel
              workOrder={workOrder}
              loading={recLoading}
              error={recError}
              budget={budget}
              onBudgetChange={setBudget}
              appliedIds={appliedIds}
              onApply={handleApply}
              onReset={handleReset}
              onRetry={() => loadRecommendations(data.topology, budget)}
            />
          </div>

          <WhatIfPanel
            topology={data.topology}
            budget={budget}
            onSubmit={handleWhatIf}
            result={whatIf}
            loading={whatIfLoading}
            error={whatIfError}
          />
        </>
      )}
    </div>
  )
}

export default App
