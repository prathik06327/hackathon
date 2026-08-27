from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.examples import DERIVED_EDGES, RECOMMENDATIONS, SYNTHETIC_TOPOLOGY, WHATIF_RESULT
from app.models import (
    DerivedEdge,
    Recommendation,
    TopologyNode,
    TopologyRequest,
    WhatIfRequest,
)

app = FastAPI(title="Attack Path Prioritization API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/topology", response_model=list[TopologyNode])
def submit_topology(topology: TopologyRequest):
    """Accept a submitted topology. Returns a hardcoded example topology
    matching the shape documented in /shared/schema.md."""
    return SYNTHETIC_TOPOLOGY["nodes"]


@app.get("/topology/synthetic", response_model=list[TopologyNode])
def get_synthetic_topology():
    """Return a hardcoded synthetic 6-node topology."""
    return SYNTHETIC_TOPOLOGY["nodes"]


@app.post("/analyze", response_model=list[DerivedEdge])
def analyze(topology: TopologyRequest):
    """Accept a topology and return hardcoded derived edges."""
    return DERIVED_EDGES


@app.post("/recommend", response_model=list[Recommendation])
def recommend(topology: TopologyRequest):
    """Accept a topology and return hardcoded ranked recommendations."""
    return RECOMMENDATIONS


@app.post("/whatif", response_model=Recommendation)
def whatif(request: WhatIfRequest):
    """Accept a proposed mitigation action and return a hardcoded
    recommendation describing its estimated effect."""
    return WHATIF_RESULT
