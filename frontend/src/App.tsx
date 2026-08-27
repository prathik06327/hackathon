import { Suspense, lazy, useState, type ComponentType } from 'react'

import { LoadingState } from '@/components/common/ui'
import { AppShell } from '@/components/layout/AppShell'
import { BootSequence } from '@/components/layout/BootSequence'
import { AttackGraphPage } from '@/pages/AttackGraph'
import { AttackPaths } from '@/pages/AttackPaths'
import { CriticalAssets } from '@/pages/CriticalAssets'
import { Hardening } from '@/pages/Hardening'
import { Methodology } from '@/pages/Methodology'
import { Overview } from '@/pages/Overview'
import { Vulnerabilities } from '@/pages/Vulnerabilities'
import { AppStateProvider, useAppState, type PageId } from '@/state/appState'

// What-If is the only page that pulls in the charting library — split it out so the
// initial bundle stays lean.
const WhatIf = lazy(() => import('@/pages/WhatIf').then((m) => ({ default: m.WhatIf })))

const PAGES: Record<PageId, ComponentType> = {
  overview: Overview,
  graph: AttackGraphPage,
  assets: CriticalAssets,
  paths: AttackPaths,
  hardening: Hardening,
  vulnerabilities: Vulnerabilities,
  whatif: WhatIf,
  methodology: Methodology,
}

function Router() {
  const { page } = useAppState()
  const Page = PAGES[page]
  return (
    <Suspense fallback={<LoadingState label="Loading simulation workspace…" />}>
      <Page />
    </Suspense>
  )
}

export default function App() {
  const [booted, setBooted] = useState(false)

  return (
    <AppStateProvider>
      {!booted && <BootSequence onDone={() => setBooted(true)} />}
      <AppShell>
        <Router />
      </AppShell>
    </AppStateProvider>
  )
}
