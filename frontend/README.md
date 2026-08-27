# MunicipalShield — frontend

React 19 + TypeScript + Vite 8 + Tailwind v4. Runs entirely on local model data; no backend
required.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | `tsc -b` then `vite build` |
| `npm run typecheck` | Type-check only |
| `npm run lint` | oxlint |
| `npm run smoke` | Mounts the app in jsdom via Vite and drives every interactive surface; fails on any console error |

`SMOKE_REDUCED_MOTION=1 npm run smoke` runs the same pass with `prefers-reduced-motion` enabled.

## Structure

```
src/
├── data/          Canonical model data — assets, graph, paths, actions, findings
├── lib/           Scoring engine, formatting, class helpers (no JSX)
├── state/         App-wide state: entry points, budget, derived surface & work order
├── hooks/         useCountUp, usePrefersReducedMotion
├── components/
│   ├── layout/      AppShell, TopBar, BootSequence, AnimatedBackground
│   ├── navigation/  Sidebar, EntryPointsFilter, RemediationConstraints
│   ├── common/      Modal, Drawer, Tooltip, ToastStack, PageHeader, ui primitives
│   ├── graph/       Attack graph canvas, layout maths, legend, detail panels
│   ├── metrics/     MetricCard, InlineStatRow
│   ├── overview/    ExecutiveInsight, NarrativeStrip
│   └── remediation/ RemediationCard and its before/after simulation
└── pages/         The eight routed pages
```

Business logic lives in `lib/` and `data/`; components read it through `state/appState.tsx`.
Every headline number derives from `data/model.ts`, so pages cannot disagree with each other.

The scoring formula in `lib/scoring.ts` is an illustrative product metric — the Methodology page
labels it as such. All data is simulated.
