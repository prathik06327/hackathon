import type { EntryPoint } from '@/types'

/**
 * Seven modelled attacker footholds. Contributions are additive, so the default
 * (all selected) selection sums exactly to the headline figures in MODEL:
 *   paths    58+52+44+38+24+8+4   = 228
 *   exposure 21.6+19.8+14.2+11.9+8.4+1.7+0.8 = 78.4
 * Five of the seven reach at least one safety-critical asset.
 */
export const ENTRY_POINTS: EntryPoint[] = [
  {
    id: 'internet',
    label: 'Internet-facing',
    short: 'Internet',
    description:
      'Unauthenticated attacker on the public internet reaching externally exposed municipal services.',
    paths: 58,
    exposure: 21.6,
    hopsToPhysical: 5,
    reachesCritical: ['chemical-dosing', 'pump-station', 'reservoir-valve', 'plc-01'],
    nodeId: 'internet',
    defaultSelected: true,
  },
  {
    id: 'contractor',
    label: 'Contractor laptop',
    short: 'Contractor',
    description:
      'Unmanaged integrator device that connects directly to the engineering VLAN during site work.',
    paths: 52,
    exposure: 19.8,
    hopsToPhysical: 4,
    reachesCritical: ['chemical-dosing', 'reservoir-valve', 'plc-01'],
    nodeId: 'contractor-laptop',
    defaultSelected: true,
  },
  {
    id: 'employee',
    label: 'Employee workstation',
    short: 'Employee WS',
    description:
      'Phished or malware-infected municipal office endpoint on the corporate IT network.',
    paths: 44,
    exposure: 14.2,
    hopsToPhysical: 5,
    reachesCritical: ['chemical-dosing', 'pump-station', 'plc-01'],
    nodeId: 'employee-ws',
    defaultSelected: true,
  },
  {
    id: 'vendor-vpn',
    label: 'Vendor VPN',
    short: 'Vendor VPN',
    description:
      'Third-party SCADA maintenance account with standing VPN access into the operations zone.',
    paths: 38,
    exposure: 11.9,
    hopsToPhysical: 5,
    reachesCritical: ['pump-station', 'reservoir-valve'],
    nodeId: 'vendor-vpn',
    defaultSelected: true,
  },
  {
    id: 'remote-gateway',
    label: 'Remote access gateway',
    short: 'Remote GW',
    description:
      'Legacy dial-home/remote support appliance still permitted inbound to the OT DMZ.',
    paths: 24,
    exposure: 8.4,
    hopsToPhysical: 6,
    reachesCritical: ['pump-station'],
    nodeId: 'remote-gw',
    defaultSelected: true,
  },
  {
    id: 'guest-wifi',
    label: 'Guest / public Wi-Fi',
    short: 'Guest Wi-Fi',
    description:
      'City hall visitor wireless. Segmented from operations — no route to a safety-critical asset.',
    paths: 8,
    exposure: 1.7,
    hopsToPhysical: null,
    reachesCritical: [],
    nodeId: 'guest-wifi',
    defaultSelected: true,
  },
  {
    id: 'kiosk',
    label: 'Public service kiosk',
    short: 'Kiosk',
    description:
      'Self-service billing terminal in the municipal lobby. Reaches IT only in the current model.',
    paths: 4,
    exposure: 0.8,
    hopsToPhysical: null,
    reachesCritical: [],
    nodeId: 'kiosk',
    defaultSelected: true,
  },
]

export const ENTRY_POINT_BY_ID = Object.fromEntries(
  ENTRY_POINTS.map((e) => [e.id, e]),
) as Record<string, EntryPoint>

export const DEFAULT_ENTRY_POINT_IDS = ENTRY_POINTS.filter((e) => e.defaultSelected).map(
  (e) => e.id,
)
