from typing import Literal, Optional

from pydantic import BaseModel, Field

Zone = Literal["it", "dmz", "supervisory", "control", "field"]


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


class TopologyRequest(BaseModel):
    nodes: list[TopologyNode]


class DerivedEdge(BaseModel):
    from_: str = Field(alias="from")
    to: str
    exploit: str
    likelihood: float

    model_config = {"populate_by_name": True}


class Recommendation(BaseModel):
    action: str
    cost: int
    paths_cut: int
    residual_shortest_path: int
    approx_bound: str


class WhatIfRequest(BaseModel):
    action: str
    nodes: Optional[list[TopologyNode]] = None
