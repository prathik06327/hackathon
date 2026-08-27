from typing import Literal, Optional

from pydantic import BaseModel, Field

Zone = Literal["it", "dmz", "supervisory", "control", "field"]
Scale = Literal["small", "medium", "large"]


class Service(BaseModel):
    name: str
    port: Optional[int] = None
    cve: Optional[str] = None


class TopologyNode(BaseModel):
    id: str
    zone: Zone
    services: list[Service] = Field(default_factory=list)
    credentials_shared_with: list[str] = Field(default_factory=list)
    is_target: bool = False
    # Set on hosts an external attacker can start from. Optional: when no
    # node carries it, the analysis layer falls back to the whole IT zone.
    is_entry_point: bool = False


class FirewallRule(BaseModel):
    from_zone: Zone
    to_zone: Zone
    action: Literal["allow", "deny"] = "deny"


class TopologyRequest(BaseModel):
    nodes: list[TopologyNode]
    firewall_rules: list[FirewallRule] = Field(default_factory=list)


class TopologyResponse(BaseModel):
    scale: str
    seed: int
    nodes: list[TopologyNode]
    firewall_rules: list[FirewallRule] = Field(default_factory=list)


class DerivedEdge(BaseModel):
    from_: str = Field(alias="from")
    to: str
    exploit: str
    likelihood: float

    model_config = {"populate_by_name": True}


class AttackPath(BaseModel):
    nodes: list[str]
    edges: list[DerivedEdge]
    likelihood: float
    length: int
    entry_point: str
    target: str


class AnalysisSummary(BaseModel):
    total_paths: int
    reachable_targets: int
    total_targets: int
    reachable_target_ids: list[str]
    entry_points: list[str]
    shortest_path_length: Optional[int] = None
    max_likelihood: float
    # True when path enumeration hit its cap, so the path list is a partial
    # (shortest-first) sample rather than the complete set.
    truncated: bool
    # True when the graph was large enough to force reduced enumeration
    # budgets rather than a full search.
    sampled: bool = False


class AnalysisResponse(BaseModel):
    edges: list[DerivedEdge]
    paths: list[AttackPath]
    summary: AnalysisSummary


class Recommendation(BaseModel):
    action: str
    cost: int
    paths_cut: int
    # None when no path to any target survives — schema.md types this as an
    # int, but "no path remains" is the outcome the tool exists to produce.
    residual_shortest_path: Optional[int] = None
    approx_bound: str

    # Extras beyond the schema shape, carried for the UI.
    id: Optional[str] = None
    kind: Optional[str] = None
    score: Optional[float] = None
    likelihood_removed: Optional[float] = None
    affected_edges: list[list[str]] = Field(default_factory=list)
    # Edges this action deletes outright, versus edges that survive with a
    # weaker exploit. Patching usually does the latter.
    removed_edges: list[list[str]] = Field(default_factory=list)
    downweighted_edges: list[list[str]] = Field(default_factory=list)
    cumulative_paths_cut: Optional[int] = None
    budget_spent: Optional[int] = None


class RecommendationResponse(BaseModel):
    recommendations: list[Recommendation]
    budget: int
    budget_spent: int
    candidates_considered: int
    original_path_count: int
    paths_eliminated: int


class ActionSpec(BaseModel):
    """A user-proposed action, as picked from the UI's dropdowns.

    Either name a candidate by ``id``, or describe it as a kind plus the host
    it applies to; the backend resolves the rest against the real graph.
    """

    id: Optional[str] = None
    kind: Optional[Literal["patch", "firewall", "rotate_credential"]] = None
    node: Optional[str] = None
    cve: Optional[str] = None
    peer: Optional[str] = None
    from_zone: Optional[Zone] = None


class WhatIfRequest(BaseModel):
    nodes: list[TopologyNode]
    firewall_rules: list[FirewallRule] = Field(default_factory=list)
    action: ActionSpec


class ScoredAction(BaseModel):
    id: str
    kind: str
    action: str
    cost: int
    paths_cut: int
    score: float
    likelihood_removed: float
    residual_shortest_path: Optional[int] = None


class WhatIfComparison(BaseModel):
    matches_recommendation: bool
    paths_cut_delta: int
    paths_cut_ratio: Optional[float] = None


class WhatIfResponse(BaseModel):
    baseline_paths: int
    proposed: ScoredAction
    recommended: Optional[ScoredAction] = None
    comparison: Optional[WhatIfComparison] = None
