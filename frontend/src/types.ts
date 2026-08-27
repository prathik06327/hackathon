/**
 * Shared domain types for the MunicipalShield attack-path model.
 * All UI numbers derive from these structures — see `src/data/*` and `src/lib/scoring.ts`.
 */

export type PurdueLevel = 0 | 1 | 2 | 3 | 4 | 5

export type Criticality = 'safety-critical' | 'high' | 'moderate' | 'low'

export type NodeKind =
  | 'entry'
  | 'server'
  | 'workstation'
  | 'hmi'
  | 'plc'
  | 'rtu'
  | 'physical'
  | 'network'

export type EdgeKind =
  | 'credential-reuse'
  | 'exploit'
  | 'permitted-flow'
  | 'physical-actuation'
  | 'inactive'

export type Effort = 'LOW' | 'MEDIUM' | 'HIGH'

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low'

export type RemediationStatus = 'Open' | 'Planned' | 'In Progress' | 'Mitigated'

/** An attacker starting position. Selecting/deselecting these drives every headline metric. */
export interface EntryPoint {
  id: string
  label: string
  short: string
  description: string
  /** Reachable attack paths contributed when this entry point is in scope. */
  paths: number
  /** Weighted exposure contributed when this entry point is in scope. */
  exposure: number
  /** Shortest hop count from here to a physical-process asset (null = cannot reach). */
  hopsToPhysical: number | null
  /** Safety-critical asset ids reachable from this entry point. */
  reachesCritical: string[]
  /** Graph node this entry point maps to. */
  nodeId: string
  defaultSelected: boolean
}

export interface Asset {
  id: string
  name: string
  type: string
  kind: NodeKind
  level: PurdueLevel
  criticality: Criticality
  zone: string
  reachable: boolean
  attackPaths: number
  /** 0–100 weighted exposure index for this asset. */
  exposure: number
  recommendedControl: string
  /** Entry point ids with at least one path terminating at this asset. */
  reachedFrom: string[]
  shortestHops: number | null
  primaryExposure: string
  findings: number
}

export interface GraphNode {
  id: string
  label: string
  kind: NodeKind
  level: PurdueLevel
  /** Column slot within its Purdue band (0-based, laid out left→right). */
  slot: number
  critical?: boolean
  assetId?: string
  note?: string
}

export interface GraphEdge {
  id: string
  from: string
  to: string
  kind: EdgeKind
  label: string
  /** How many enumerated attack paths traverse this transition. */
  pathCount: number
  risk: 'High' | 'Medium' | 'Low'
  /** Entry points whose paths use this transition. */
  entryPoints: string[]
  /** Marks the shared chokepoint surfaced by "Find the Highest-Impact Fix". */
  chokepoint?: boolean
}

export interface AttackPathHop {
  nodeId: string
  label: string
  via?: EdgeKind
  viaLabel?: string
}

export interface AttackPath {
  id: string
  index: number
  entryPointId: string
  hops: AttackPathHop[]
  hopCount: number
  risk: number
  exposure: number
  criticalAssets: string[]
  /** Edge ids traversed, used for chokepoint analysis. */
  transitions: string[]
}

export interface HardeningAction {
  id: string
  title: string
  description: string
  effort: Effort
  category: string
  cost: number
  downtime: string
  pathsCut: number
  /** Percentage points of the total weighted exposure removed. */
  exposureCutPct: number
  /** Safety-critical asset ids no longer reachable after this action. */
  criticalDerisked: string[]
  /** Entry point ids fully cut off. */
  entryPointsCut: string[]
  boundaries: string[]
  rationale: string
  /** Graph edge ids severed by this action — drives the before/after animation. */
  cutsEdges: string[]
  relatedVulns: string[]
}

export interface ScoredAction extends HardeningAction {
  impactScore: number
  efficiency: number
  rank: number
}

export interface Vulnerability {
  id: string
  assetId: string
  assetName: string
  title: string
  severity: Severity
  cvss: number
  exploitability: 'Weaponised' | 'PoC' | 'Functional' | 'Theoretical'
  reachable: boolean
  onCriticalPath: boolean
  pathCount: number
  level: PurdueLevel
  recommendedAction: string
  status: RemediationStatus
}

export interface SimulationResult {
  paths: number
  exposure: number
  criticalReachable: number
  pathsCut: number
  exposureCutPct: number
  criticalDerisked: number
}
