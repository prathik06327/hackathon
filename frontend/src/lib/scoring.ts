import { ENTRY_POINTS } from '@/data/entryPoints'
import { GRAPH_EDGES } from '@/data/graph'
import { CRITICAL_ASSET_IDS, MODEL } from '@/data/model'
import type { HardeningAction, ScoredAction } from '@/types'

/**
 * Illustrative product scoring model — see the Methodology page.
 * Weights are a product decision, not a published algorithm:
 *   impact     = 100 × (0.32·pathCutFraction + 0.23·exposureCutFraction + 0.45·criticalDeriskedFraction)
 *   efficiency = impact / (10 × costUnits)
 */
export const SCORING_WEIGHTS = { paths: 0.32, exposure: 0.23, critical: 0.45 } as const

export interface AttackSurface {
  /** Reachable attack paths for the current entry-point selection. */
  paths: number
  /** Weighted attack-path exposure for the current selection. */
  exposure: number
  /** Safety-critical assets reachable from at least one selected entry point. */
  criticalReachable: number
  criticalReachableIds: string[]
  /** Shortest hop count from any selected entry point to physical control. */
  shortestHops: number | null
  /** Selected entry points that reach a safety-critical asset. */
  entryPointsReachingCritical: number
  selectedCount: number
  /** Graph edges traversed by at least one path from the selection. */
  activeEdgeIds: Set<string>
  reachableNodeIds: Set<string>
}

export function computeSurface(selectedIds: string[]): AttackSurface {
  const selected = ENTRY_POINTS.filter((e) => selectedIds.includes(e.id))

  const paths = selected.reduce((sum, e) => sum + e.paths, 0)
  const exposure = round1(selected.reduce((sum, e) => sum + e.exposure, 0))

  const criticalReachableIds = CRITICAL_ASSET_IDS.filter((id) =>
    selected.some((e) => e.reachesCritical.includes(id)),
  )

  const hops = selected
    .map((e) => e.hopsToPhysical)
    .filter((h): h is number => h !== null)

  const activeEdgeIds = new Set<string>()
  for (const edge of GRAPH_EDGES) {
    if (edge.kind === 'inactive') continue
    if (edge.entryPoints.some((id) => selectedIds.includes(id))) {
      activeEdgeIds.add(edge.id)
    }
  }

  const reachableNodeIds = new Set<string>()
  for (const e of selected) reachableNodeIds.add(e.nodeId)
  for (const edge of GRAPH_EDGES) {
    if (activeEdgeIds.has(edge.id)) {
      reachableNodeIds.add(edge.from)
      reachableNodeIds.add(edge.to)
    }
  }

  return {
    paths,
    exposure,
    criticalReachable: criticalReachableIds.length,
    criticalReachableIds: [...criticalReachableIds],
    shortestHops: hops.length ? Math.min(...hops) : null,
    entryPointsReachingCritical: selected.filter((e) => e.reachesCritical.length > 0).length,
    selectedCount: selected.length,
    activeEdgeIds,
    reachableNodeIds,
  }
}

export function scoreAction(action: HardeningAction): { impactScore: number; efficiency: number } {
  const pathFraction = action.pathsCut / MODEL.baselinePaths
  const exposureFraction = action.exposureCutPct / 100
  const criticalFraction = action.criticalDerisked.length / MODEL.totalCritical

  const impactScore =
    100 *
    (SCORING_WEIGHTS.paths * pathFraction +
      SCORING_WEIGHTS.exposure * exposureFraction +
      SCORING_WEIGHTS.critical * criticalFraction)

  return {
    impactScore: round2(impactScore),
    efficiency: round2(impactScore / (10 * action.cost)),
  }
}

export function rankActions(actions: HardeningAction[]): ScoredAction[] {
  return actions
    .map((action) => ({ ...action, ...scoreAction(action), rank: 0 }))
    .sort((a, b) => b.efficiency - a.efficiency || b.pathsCut - a.pathsCut)
    .map((action, i) => ({ ...action, rank: i + 1 }))
}

/**
 * Greedy budget-constrained selection: take actions in efficiency order while
 * they fit the remaining budget. Mirrors how the engine builds a work order.
 */
export function selectWithinBudget(ranked: ScoredAction[], budget: number): ScoredAction[] {
  const chosen: ScoredAction[] = []
  let remaining = budget
  for (const action of ranked) {
    if (action.cost <= remaining) {
      chosen.push(action)
      remaining -= action.cost
    }
  }
  return chosen
}

export interface CombinedEffect {
  actions: number
  cost: number
  pathsCut: number
  exposureCutPct: number
  criticalDerisked: string[]
  entryPointsCut: string[]
  residualPaths: number
  residualExposure: number
}

/**
 * Attack paths overlap, so effects are not additive. Each successive action is
 * discounted by 1/(1 + 0.4·i) — an overlap allowance, labelled as such in the UI.
 */
export function combineEffects(
  actions: ScoredAction[],
  surface: { paths: number; exposure: number },
): CombinedEffect {
  const ordered = [...actions].sort((a, b) => b.pathsCut - a.pathsCut)

  let pathsCut = 0
  let exposureCutPct = 0
  ordered.forEach((action, i) => {
    const factor = 1 / (1 + 0.4 * i)
    pathsCut += action.pathsCut * factor
    exposureCutPct += action.exposureCutPct * factor
  })

  const cappedPathsCut = Math.min(Math.round(pathsCut), Math.max(surface.paths - 12, 0))
  const cappedExposure = Math.min(round1(exposureCutPct), 92)

  return {
    actions: actions.length,
    cost: actions.reduce((sum, a) => sum + a.cost, 0),
    pathsCut: cappedPathsCut,
    exposureCutPct: cappedExposure,
    criticalDerisked: [...new Set(actions.flatMap((a) => a.criticalDerisked))],
    entryPointsCut: [...new Set(actions.flatMap((a) => a.entryPointsCut))],
    residualPaths: Math.max(surface.paths - cappedPathsCut, 0),
    residualExposure: round1(Math.max(surface.exposure * (1 - cappedExposure / 100), 0)),
  }
}

export interface SimulatedState {
  paths: number
  exposure: number
  criticalReachable: number
  pathsCut: number
  exposureCutPct: number
  criticalDerisked: number
  entryPointsCut: number
}

/** Applies one action to the current surface — powers the What-If page. */
export function simulateAction(
  action: ScoredAction | null,
  surface: AttackSurface,
): SimulatedState {
  if (!action) {
    return {
      paths: surface.paths,
      exposure: surface.exposure,
      criticalReachable: surface.criticalReachable,
      pathsCut: 0,
      exposureCutPct: 0,
      criticalDerisked: 0,
      entryPointsCut: 0,
    }
  }

  // Only count effects that apply to assets/entry points still in scope.
  const derisked = action.criticalDerisked.filter((id) =>
    surface.criticalReachableIds.includes(id),
  )
  const scale = surface.paths / MODEL.baselinePaths
  const pathsCut = Math.min(Math.round(action.pathsCut * scale), surface.paths)
  const exposureCutPct = round1(action.exposureCutPct * scale)

  return {
    paths: surface.paths - pathsCut,
    exposure: round1(Math.max(surface.exposure * (1 - exposureCutPct / 100), 0)),
    criticalReachable: surface.criticalReachable - derisked.length,
    pathsCut,
    exposureCutPct,
    criticalDerisked: derisked.length,
    entryPointsCut: action.entryPointsCut.length,
  }
}

export function round1(n: number) {
  return Math.round(n * 10) / 10
}

export function round2(n: number) {
  return Math.round(n * 100) / 100
}
