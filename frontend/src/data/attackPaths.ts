import type { AttackPath, AttackPathHop } from '@/types'

import { EDGE_BY_ID, NODE_BY_ID } from './graph'
import { CRITICAL_ASSET_IDS } from './model'

/**
 * A representative sample of the 228 enumerated paths. Each entry lists the starting
 * node followed by the edge ids traversed; node labels, hop counts, critical-asset
 * hits and transition lists are all derived from the graph so nothing can drift.
 */
interface PathSpec {
  entryPointId: string
  start: string
  edges: string[]
  risk: number
  exposure: number
}

const PATH_SPECS: PathSpec[] = [
  { entryPointId: 'contractor', start: 'contractor-laptop', edges: ['e-con-vlan', 'e-vlan-dmz', 'e-dmz-scada', 'e-scada-plc1'], risk: 96, exposure: 9.4 },
  { entryPointId: 'contractor', start: 'contractor-laptop', edges: ['e-con-vlan', 'e-vlan-engws', 'e-engws-hmi2', 'e-hmi2-plc1', 'e-plc1-dose'], risk: 98, exposure: 11.2 },
  { entryPointId: 'internet', start: 'internet', edges: ['e-int-jump', 'e-jump-engws', 'e-engws-hmi2', 'e-hmi2-plc1', 'e-plc1-dose'], risk: 94, exposure: 10.6 },
  { entryPointId: 'employee', start: 'employee-ws', edges: ['e-emp-idp', 'e-idp-jump', 'e-jump-engws', 'e-engws-scada', 'e-scada-plc2'], risk: 88, exposure: 8.1 },
  { entryPointId: 'vendor-vpn', start: 'vendor-vpn', edges: ['e-vpn-hist', 'e-hist-scada', 'e-scada-hmi1', 'e-hmi1-plc2', 'e-plc2-pump'], risk: 91, exposure: 9.0 },
  { entryPointId: 'remote-gateway', start: 'remote-gw', edges: ['e-rgw-dmz', 'e-dmz-hist', 'e-hist-scada', 'e-scada-hmi1', 'e-hmi1-plc2', 'e-plc2-pump'], risk: 85, exposure: 7.4 },
  { entryPointId: 'internet', start: 'internet', edges: ['e-int-billing', 'e-billing-idp', 'e-idp-jump', 'e-jump-engws', 'e-engws-scada', 'e-scada-rtu'], risk: 79, exposure: 6.2 },
  { entryPointId: 'contractor', start: 'contractor-laptop', edges: ['e-con-vlan', 'e-vlan-engws', 'e-engws-scada', 'e-scada-rtu', 'e-rtu-valve'], risk: 93, exposure: 9.8 },
  { entryPointId: 'employee', start: 'employee-ws', edges: ['e-emp-file', 'e-file-engws', 'e-engws-hmi2', 'e-hmi2-plc1', 'e-plc1-dose'], risk: 90, exposure: 8.7 },
  { entryPointId: 'internet', start: 'internet', edges: ['e-int-jump', 'e-jump-engws', 'e-engws-scada', 'e-scada-hmi1', 'e-hmi1-plc1'], risk: 92, exposure: 9.1 },
  { entryPointId: 'employee', start: 'employee-ws', edges: ['e-emp-idp', 'e-idp-vlan', 'e-vlan-engws', 'e-engws-hmi2', 'e-hmi2-plc1', 'e-plc1-dose'], risk: 83, exposure: 7.0 },
  { entryPointId: 'contractor', start: 'contractor-laptop', edges: ['e-con-file', 'e-file-engws', 'e-engws-scada', 'e-scada-plc1', 'e-plc1-dose'], risk: 87, exposure: 8.3 },
  { entryPointId: 'internet', start: 'internet', edges: ['e-int-jump', 'e-jump-engws', 'e-engws-hmi2', 'e-hmi2-hmi1', 'e-hmi1-plc2', 'e-plc2-pump'], risk: 81, exposure: 6.8 },
  { entryPointId: 'remote-gateway', start: 'remote-gw', edges: ['e-rgw-dmz', 'e-dmz-hist', 'e-hist-scada', 'e-scada-hmi1', 'e-hmi1-plc1', 'e-plc1-dose'], risk: 86, exposure: 7.7 },
  { entryPointId: 'vendor-vpn', start: 'vendor-vpn', edges: ['e-vpn-dmz', 'e-dmz-hist', 'e-hist-scada', 'e-scada-hmi1', 'e-hmi1-plc1'], risk: 84, exposure: 7.2 },
  { entryPointId: 'internet', start: 'internet', edges: ['e-int-billing', 'e-billing-idp', 'e-idp-jump', 'e-jump-engws', 'e-engws-scada', 'e-scada-rtu', 'e-rtu-valve'], risk: 76, exposure: 5.4 },
  { entryPointId: 'guest-wifi', start: 'guest-wifi', edges: ['e-gw-billing'], risk: 28, exposure: 1.1 },
  { entryPointId: 'kiosk', start: 'kiosk', edges: ['e-kio-billing'], risk: 22, exposure: 0.8 },
]

function buildPath(spec: PathSpec, index: number): AttackPath {
  const hops: AttackPathHop[] = [
    { nodeId: spec.start, label: NODE_BY_ID[spec.start].label },
  ]

  for (const edgeId of spec.edges) {
    const edge = EDGE_BY_ID[edgeId]
    hops.push({
      nodeId: edge.to,
      label: NODE_BY_ID[edge.to].label,
      via: edge.kind,
      viaLabel: edge.label,
    })
  }

  const criticalAssets = hops
    .map((h) => h.nodeId)
    .filter((id): id is (typeof CRITICAL_ASSET_IDS)[number] =>
      (CRITICAL_ASSET_IDS as readonly string[]).includes(id),
    )

  return {
    id: `PATH-${String(index + 1).padStart(3, '0')}`,
    index: index + 1,
    entryPointId: spec.entryPointId,
    hops,
    hopCount: spec.edges.length,
    risk: spec.risk,
    exposure: spec.exposure,
    criticalAssets: [...new Set(criticalAssets)],
    transitions: spec.edges,
  }
}

export const ATTACK_PATHS: AttackPath[] = PATH_SPECS.map(buildPath)

/** Transitions ranked by how many enumerated paths depend on them. */
export function chokepointRanking(paths: AttackPath[]) {
  const counts = new Map<string, number>()
  for (const path of paths) {
    for (const edgeId of path.transitions) {
      counts.set(edgeId, (counts.get(edgeId) ?? 0) + 1)
    }
  }
  return [...counts.entries()]
    .map(([edgeId, sampleCount]) => ({
      edgeId,
      sampleCount,
      modelCount: EDGE_BY_ID[edgeId]?.pathCount ?? 0,
      edge: EDGE_BY_ID[edgeId],
    }))
    .filter((c) => c.edge)
    .sort((a, b) => b.modelCount - a.modelCount)
}
