# MunicipalShield

**Attack Path Intelligence for Critical Municipal Infrastructure**

> From 400 vulnerabilities to the few hardening actions that break the most dangerous attack paths.

A municipal ICS network can carry hundreds of vulnerabilities while the security team has one
maintenance window a month. MunicipalShield models the network as an attack graph, works out which
paths an attacker can actually traverse to safety-critical assets, and ranks the hardening actions
that cut the largest number of those paths for the available operational budget.

## Repository layout

```
backend/    FastAPI service (attack graph, recommendations, what-if, PDF export)
frontend/   MunicipalShield React + TypeScript command centre
shared/     JSON schemas and sample data shared by both sides
```

## Frontend

The frontend is a self-contained React 19 + TypeScript + Vite + Tailwind v4 application. It runs
entirely on local model data in `src/data/` and needs no backend to start.

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run build` | Type-checks with `tsc -b`, then produces a production build |
| `npm run typecheck` | Type-check only |
| `npm run lint` | oxlint |
| `npm run smoke` | Mounts the app in jsdom and drives every interactive surface, failing on any console error |

Set `SMOKE_REDUCED_MOTION=1` to run the smoke pass with `prefers-reduced-motion` enabled.

### Pages

Overview · Attack Graph · Critical Assets · Attack Paths · Hardening Prioritisation ·
Vulnerability Inventory · What-If Analysis · Methodology

### Model data

All figures are simulated demonstration data. `src/data/model.ts` holds the canonical constants and
every page derives from them, so the numbers cannot contradict each other. The scoring model in
`src/lib/scoring.ts` is an illustrative product metric, documented as such on the Methodology page —
it is not a published algorithm.

## Backend

```bash
cd backend
python -m venv venv
venv\Scripts\Activate.ps1     # Windows; use `source venv/bin/activate` on macOS/Linux
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The API is served at `http://localhost:8000` (`/docs` for the OpenAPI UI). The frontend does not
currently call it — `frontend/.env` still carries `VITE_API_BASE_URL` for when the two are wired
together.

## Shared

`shared/schemas` holds JSON schema definitions and `shared/sample_data` holds sample topology and
scan output that both sides can reference.
