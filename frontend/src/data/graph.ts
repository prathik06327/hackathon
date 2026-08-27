import type { GraphEdge, GraphNode, PurdueLevel } from '@/types'

export const PURDUE_BANDS: { level: PurdueLevel; label: string; caption: string }[] = [
  { level: 5, label: 'LEVEL 5 — ENTERPRISE / EXTERNAL', caption: 'Attacker footholds' },
  { level: 4, label: 'LEVEL 4 — BUSINESS / IT', caption: 'Corporate services' },
  { level: 3, label: 'LEVEL 3 — OPERATIONS', caption: 'Site operations & DMZ' },
  { level: 2, label: 'LEVEL 2 — SUPERVISORY', caption: 'SCADA & HMI' },
  { level: 1, label: 'LEVEL 1 — CONTROL', caption: 'Controllers' },
  { level: 0, label: 'LEVEL 0 — PHYSICAL PROCESS', caption: 'Actuation & safety' },
]

export const GRAPH_NODES: GraphNode[] = [
  // Level 5 — attacker entry points
  { id: 'internet', label: 'Internet', kind: 'entry', level: 5, slot: 0 },
  { id: 'contractor-laptop', label: 'Contractor Laptop', kind: 'entry', level: 5, slot: 1 },
  { id: 'employee-ws', label: 'Employee WS', kind: 'entry', level: 5, slot: 2 },
  { id: 'vendor-vpn', label: 'Vendor VPN', kind: 'entry', level: 5, slot: 3 },
  { id: 'remote-gw', label: 'Remote Access GW', kind: 'entry', level: 5, slot: 4 },
  { id: 'guest-wifi', label: 'Guest Wi-Fi', kind: 'entry', level: 5, slot: 5 },
  { id: 'kiosk', label: 'Service Kiosk', kind: 'entry', level: 5, slot: 6 },

  // Level 4 — business / IT
  { id: 'identity-server', label: 'Identity Server', kind: 'server', level: 4, slot: 1 },
  { id: 'corp-jump', label: 'Jump Server', kind: 'server', level: 4, slot: 2 },
  { id: 'file-server', label: 'File Server', kind: 'server', level: 4, slot: 3 },
  { id: 'billing-app', label: 'Billing Portal', kind: 'server', level: 4, slot: 5 },

  // Level 3 — operations
  { id: 'eng-vlan', label: 'Engineering VLAN', kind: 'network', level: 3, slot: 1 },
  { id: 'eng-ws', label: 'ENG-WS-04', kind: 'workstation', level: 3, slot: 2 },
  { id: 'ot-dmz', label: 'OT DMZ', kind: 'network', level: 3, slot: 4 },
  { id: 'historian', label: 'Historian', kind: 'server', level: 3, slot: 5 },

  // Level 2 — supervisory
  { id: 'hmi-02', label: 'Engineering HMI', kind: 'hmi', level: 2, slot: 1, assetId: 'hmi-02' },
  { id: 'scada-server', label: 'SCADA Server', kind: 'server', level: 2, slot: 3, assetId: 'scada-server' },
  { id: 'hmi-01', label: 'HMI-01', kind: 'hmi', level: 2, slot: 5, assetId: 'hmi-01' },

  // Level 1 — control
  { id: 'plc-01', label: 'PLC-01', kind: 'plc', level: 1, slot: 1, critical: true, assetId: 'plc-01', note: 'Chemical dosing controller' },
  { id: 'plc-02', label: 'PLC-02', kind: 'plc', level: 1, slot: 3, assetId: 'plc-02', note: 'Pump motor controller' },
  { id: 'rtu-07', label: 'RTU-07', kind: 'rtu', level: 1, slot: 5, assetId: 'rtu-07', note: 'Reservoir telemetry unit' },

  // Level 0 — physical process
  { id: 'chemical-dosing', label: 'Chemical Dosing', kind: 'physical', level: 0, slot: 1, critical: true, assetId: 'chemical-dosing' },
  { id: 'pump-station', label: 'Pump Station', kind: 'physical', level: 0, slot: 3, critical: true, assetId: 'pump-station' },
  { id: 'reservoir-valve', label: 'Reservoir Valve', kind: 'physical', level: 0, slot: 5, critical: true, assetId: 'reservoir-valve' },
]

/** Entry points that feed the shared OT core (everything except the two segmented footholds). */
const OT5 = ['internet', 'contractor', 'employee', 'vendor-vpn', 'remote-gateway']
const IT3 = ['internet', 'contractor', 'employee']

export const GRAPH_EDGES: GraphEdge[] = [
  // --- Entry into IT / OT ---
  { id: 'e-int-billing', from: 'internet', to: 'billing-app', kind: 'exploit', label: 'Unauthenticated RCE in public billing portal', pathCount: 26, risk: 'High', entryPoints: ['internet'] },
  { id: 'e-int-jump', from: 'internet', to: 'corp-jump', kind: 'exploit', label: 'Exposed RDP gateway, password spray', pathCount: 32, risk: 'High', entryPoints: ['internet'] },
  { id: 'e-con-vlan', from: 'contractor-laptop', to: 'eng-vlan', kind: 'credential-reuse', label: 'Unmanaged device joins engineering VLAN with shared integrator credentials', pathCount: 47, risk: 'High', entryPoints: ['contractor'], chokepoint: true },
  { id: 'e-con-file', from: 'contractor-laptop', to: 'file-server', kind: 'credential-reuse', label: 'Cached domain credentials on contractor device', pathCount: 12, risk: 'Medium', entryPoints: ['contractor'] },
  { id: 'e-emp-idp', from: 'employee-ws', to: 'identity-server', kind: 'credential-reuse', label: 'Token theft from phished office endpoint', pathCount: 29, risk: 'High', entryPoints: ['employee'] },
  { id: 'e-emp-file', from: 'employee-ws', to: 'file-server', kind: 'permitted-flow', label: 'Standard SMB file share access', pathCount: 18, risk: 'Medium', entryPoints: ['employee'] },
  { id: 'e-vpn-dmz', from: 'vendor-vpn', to: 'ot-dmz', kind: 'permitted-flow', label: 'Standing vendor maintenance tunnel into the OT DMZ', pathCount: 31, risk: 'High', entryPoints: ['vendor-vpn'] },
  { id: 'e-vpn-hist', from: 'vendor-vpn', to: 'historian', kind: 'credential-reuse', label: 'Shared vendor service account on the historian', pathCount: 14, risk: 'Medium', entryPoints: ['vendor-vpn'] },
  { id: 'e-rgw-dmz', from: 'remote-gw', to: 'ot-dmz', kind: 'exploit', label: 'Legacy remote-support appliance, unauthenticated bypass', pathCount: 24, risk: 'High', entryPoints: ['remote-gateway'] },
  { id: 'e-gw-billing', from: 'guest-wifi', to: 'billing-app', kind: 'exploit', label: 'Guest wireless reaches the billing portal front end', pathCount: 8, risk: 'Low', entryPoints: ['guest-wifi'] },
  { id: 'e-kio-billing', from: 'kiosk', to: 'billing-app', kind: 'credential-reuse', label: 'Kiosk service account reuse', pathCount: 4, risk: 'Low', entryPoints: ['kiosk'] },

  // --- IT lateral movement ---
  { id: 'e-billing-idp', from: 'billing-app', to: 'identity-server', kind: 'credential-reuse', label: 'Portal service account is a domain user', pathCount: 21, risk: 'Medium', entryPoints: ['internet'] },
  { id: 'e-idp-jump', from: 'identity-server', to: 'corp-jump', kind: 'credential-reuse', label: 'Kerberoasted admin ticket replayed on the jump host', pathCount: 27, risk: 'High', entryPoints: ['employee', 'internet'] },
  { id: 'e-idp-vlan', from: 'identity-server', to: 'eng-vlan', kind: 'credential-reuse', label: 'Engineering group membership grants VLAN access', pathCount: 16, risk: 'Medium', entryPoints: ['employee', 'internet'] },
  { id: 'e-file-engws', from: 'file-server', to: 'eng-ws', kind: 'exploit', label: 'Malicious project file opened on the engineering workstation', pathCount: 19, risk: 'Medium', entryPoints: ['contractor', 'employee'] },
  { id: 'e-jump-engws', from: 'corp-jump', to: 'eng-ws', kind: 'permitted-flow', label: 'Jump host is permitted RDP to engineering', pathCount: 34, risk: 'High', entryPoints: ['internet', 'employee'] },

  // --- Operations ---
  { id: 'e-vlan-engws', from: 'eng-vlan', to: 'eng-ws', kind: 'permitted-flow', label: 'Flat engineering VLAN — any host reaches ENG-WS-04', pathCount: 41, risk: 'High', entryPoints: IT3 },
  { id: 'e-vlan-dmz', from: 'eng-vlan', to: 'ot-dmz', kind: 'permitted-flow', label: 'Engineering VLAN permitted into the OT DMZ', pathCount: 23, risk: 'High', entryPoints: IT3 },
  { id: 'e-dmz-hist', from: 'ot-dmz', to: 'historian', kind: 'permitted-flow', label: 'Bi-directional historian replication through the DMZ', pathCount: 33, risk: 'Medium', entryPoints: OT5 },
  { id: 'e-dmz-scada', from: 'ot-dmz', to: 'scada-server', kind: 'permitted-flow', label: 'DMZ hosts permitted to the SCADA front end', pathCount: 29, risk: 'High', entryPoints: OT5 },
  { id: 'e-hist-scada', from: 'historian', to: 'scada-server', kind: 'credential-reuse', label: 'Historian collector account is a SCADA operator', pathCount: 22, risk: 'Medium', entryPoints: OT5 },
  { id: 'e-engws-hmi2', from: 'eng-ws', to: 'hmi-02', kind: 'permitted-flow', label: 'Engineering software pushes projects to the engineering HMI', pathCount: 38, risk: 'High', entryPoints: IT3 },
  { id: 'e-engws-scada', from: 'eng-ws', to: 'scada-server', kind: 'exploit', label: 'Unpatched SCADA client RPC service', pathCount: 26, risk: 'High', entryPoints: IT3 },

  // --- Supervisory ---
  { id: 'e-scada-hmi1', from: 'scada-server', to: 'hmi-01', kind: 'permitted-flow', label: 'SCADA server drives the operator HMI', pathCount: 35, risk: 'High', entryPoints: OT5 },
  { id: 'e-scada-hmi2', from: 'scada-server', to: 'hmi-02', kind: 'permitted-flow', label: 'SCADA server tag sync to engineering HMI', pathCount: 14, risk: 'Medium', entryPoints: OT5 },
  { id: 'e-hmi2-hmi1', from: 'hmi-02', to: 'hmi-01', kind: 'credential-reuse', label: 'Shared local operator account across HMIs', pathCount: 17, risk: 'Medium', entryPoints: IT3 },

  // --- Supervisory → control ---
  { id: 'e-hmi1-plc1', from: 'hmi-01', to: 'plc-01', kind: 'permitted-flow', label: 'Unauthenticated Modbus writes from HMI to controller', pathCount: 18, risk: 'High', entryPoints: OT5 },
  { id: 'e-hmi2-plc1', from: 'hmi-02', to: 'plc-01', kind: 'permitted-flow', label: 'Engineering HMI can download logic to PLC-01', pathCount: 11, risk: 'Medium', entryPoints: IT3 },
  { id: 'e-scada-plc1', from: 'scada-server', to: 'plc-01', kind: 'permitted-flow', label: 'Direct SCADA polling channel to PLC-01', pathCount: 5, risk: 'Medium', entryPoints: OT5 },
  { id: 'e-hmi1-plc2', from: 'hmi-01', to: 'plc-02', kind: 'permitted-flow', label: 'Operator HMI writes pump setpoints', pathCount: 21, risk: 'High', entryPoints: OT5 },
  { id: 'e-scada-plc2', from: 'scada-server', to: 'plc-02', kind: 'permitted-flow', label: 'SCADA polling channel to PLC-02', pathCount: 9, risk: 'Medium', entryPoints: OT5 },
  { id: 'e-scada-rtu', from: 'scada-server', to: 'rtu-07', kind: 'permitted-flow', label: 'Telemetry poll and command to RTU-07', pathCount: 16, risk: 'Medium', entryPoints: OT5 },
  { id: 'e-hmi2-rtu', from: 'hmi-02', to: 'rtu-07', kind: 'exploit', label: 'Legacy firmware command injection over serial-to-IP bridge', pathCount: 7, risk: 'Low', entryPoints: IT3 },

  // --- Control → physical process ---
  { id: 'e-plc1-dose', from: 'plc-01', to: 'chemical-dosing', kind: 'physical-actuation', label: 'Dosing pump setpoint override — water quality impact', pathCount: 29, risk: 'High', entryPoints: OT5 },
  { id: 'e-plc1-valve', from: 'plc-01', to: 'reservoir-valve', kind: 'physical-actuation', label: 'Backup valve interlock controlled by PLC-01', pathCount: 8, risk: 'Medium', entryPoints: OT5 },
  { id: 'e-plc2-pump', from: 'plc-02', to: 'pump-station', kind: 'physical-actuation', label: 'Pump start/stop and deadhead pressure control', pathCount: 26, risk: 'High', entryPoints: OT5 },
  { id: 'e-rtu-valve', from: 'rtu-07', to: 'reservoir-valve', kind: 'physical-actuation', label: 'Reservoir outlet valve actuation', pathCount: 19, risk: 'High', entryPoints: OT5 },

  // --- Modelled but not attacker-reachable ---
  { id: 'e-kio-idp', from: 'kiosk', to: 'identity-server', kind: 'inactive', label: 'Blocked by kiosk egress policy', pathCount: 0, risk: 'Low', entryPoints: [] },
  { id: 'e-gw-file', from: 'guest-wifi', to: 'file-server', kind: 'inactive', label: 'Blocked by guest network isolation', pathCount: 0, risk: 'Low', entryPoints: [] },
  { id: 'e-hist-plc2', from: 'historian', to: 'plc-02', kind: 'inactive', label: 'Blocked by read-only historian collector', pathCount: 0, risk: 'Low', entryPoints: [] },
]

export const NODE_BY_ID = Object.fromEntries(GRAPH_NODES.map((n) => [n.id, n])) as Record<
  string,
  GraphNode
>

export const EDGE_BY_ID = Object.fromEntries(GRAPH_EDGES.map((e) => [e.id, e])) as Record<
  string,
  GraphEdge
>

export const EDGE_KIND_META = {
  'credential-reuse': { label: 'Credential Reuse', color: '#a78bfa' },
  exploit: { label: 'Exploit', color: '#f43f5e' },
  'permitted-flow': { label: 'Permitted Flow', color: '#22d3ee' },
  'physical-actuation': { label: 'Physical Actuation', color: '#f59e0b' },
  inactive: { label: 'Not on a Path', color: '#33415a' },
} as const

/** The transition surfaced by the "Find the Highest-Impact Fix" scan. */
export const CHOKEPOINT_EDGE_ID = 'e-con-vlan'
