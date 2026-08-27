import {
  Activity,
  Crosshair,
  Factory,
  Layers,
  Network,
  Route,
  ShieldCheck,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'

import type { PageId } from '@/state/appState'

export interface NavEntry {
  id: PageId
  label: string
  icon: LucideIcon
  hint: string
}

export const NAV_ENTRIES: NavEntry[] = [
  { id: 'overview', label: 'Overview', icon: Activity, hint: 'Executive attack-surface summary' },
  { id: 'graph', label: 'Attack Graph', icon: Network, hint: 'Purdue-layered reachability model' },
  { id: 'assets', label: 'Critical Assets', icon: Factory, hint: 'Safety-critical exposure' },
  { id: 'paths', label: 'Attack Paths', icon: Route, hint: 'Enumerated attacker routes' },
  { id: 'hardening', label: 'Hardening Prioritisation', icon: ShieldCheck, hint: 'Recommended work order' },
  { id: 'vulnerabilities', label: 'Vulnerability Inventory', icon: TriangleAlert, hint: 'All ingested findings' },
  { id: 'whatif', label: 'What-If Analysis', icon: Crosshair, hint: 'Simulate a hardening action' },
  { id: 'methodology', label: 'Methodology', icon: Layers, hint: 'How the ranking works' },
]
