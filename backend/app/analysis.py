"""Shared analysis plumbing and the graph-size safety valve."""

from __future__ import annotations

import networkx as nx
from fastapi import HTTPException

from graph.graph_builder import build_graph, get_entry_points, get_targets
from graph.path_analysis import get_reachable_targets

# Above this, path enumeration is abandoned in favour of a sampled cap: the
# number of simple paths grows exponentially with graph size, so exhaustive
# enumeration on a large flat network never returns.
SAMPLING_NODE_THRESHOLD = 200

# Beyond this even sampling is not worth attempting inside a request.
HARD_NODE_LIMIT = 2000

# Enumeration budgets: generous below the threshold, deliberately tight above.
FULL_MAX_DEPTH = 8
FULL_MAX_PATHS = 2000
SAMPLED_MAX_DEPTH = 5
SAMPLED_MAX_PATHS = 300


def analysis_limits(node_count: int) -> dict:
    """Enumeration budget appropriate to a graph of ``node_count`` hosts."""
    if node_count > SAMPLING_NODE_THRESHOLD:
        return {
            "max_depth": SAMPLED_MAX_DEPTH,
            "max_paths": SAMPLED_MAX_PATHS,
            "sampled": True,
        }
    return {"max_depth": FULL_MAX_DEPTH, "max_paths": FULL_MAX_PATHS, "sampled": False}


def _fail(status: int, message: str, kind: str) -> HTTPException:
    return HTTPException(status_code=status, detail={"message": message, "type": kind})


def require_reachable_target(
    graph: nx.DiGraph, entry_points: list[str], targets: list[str]
) -> None:
    """Reject a topology where no attacker route to a target exists.

    Only endpoints that must *act* on paths call this. ``/analyze`` does not:
    a topology with no reachable target is a legitimate, and rather good,
    analysis result, and turning it into an error would hide the one answer a
    defender most wants to see.
    """
    if not get_reachable_targets(graph, entry_points, targets):
        raise _fail(
            422,
            "No attacker path reaches any target in this topology, so there is "
            "nothing to prioritise. Analyse it with /analyze to confirm.",
            "no_attack_path",
        )


def require_candidates(candidates: list) -> None:
    """Reject an empty candidate set rather than returning an empty plan."""
    if not candidates:
        raise _fail(
            422,
            "No hardening actions could be derived from this topology: it has no "
            "CVEs, shared credentials, or cross-zone traffic to act on.",
            "no_candidate_actions",
        )


def prepare(topology: dict) -> tuple[nx.DiGraph, list[str], list[str], dict]:
    """Validate size, build the graph, and pick an enumeration budget.

    Raises a 413 with an actionable message when the topology is too large to
    analyse in a request, rather than hanging until the client times out.
    """
    node_count = len(topology.get("nodes", []))

    if node_count == 0:
        raise _fail(422, "Topology contains no nodes.", "empty_topology")

    if node_count > HARD_NODE_LIMIT:
        raise _fail(
            413,
            f"Topology has {node_count} nodes, above the {HARD_NODE_LIMIT}-node "
            "limit for interactive analysis. Attack-path enumeration grows "
            "exponentially with graph size. Split the topology by site or zone "
            "and analyse each separately.",
            "topology_too_large",
        )

    graph = build_graph(topology)
    entry_points = get_entry_points(graph)
    targets = get_targets(graph)

    if not targets:
        raise _fail(
            422,
            "Topology has no nodes marked is_target, so there is nothing to defend.",
            "no_targets",
        )
    if not entry_points:
        raise _fail(
            422,
            "Topology has no entry points: mark at least one node "
            "is_entry_point, or include a node in the 'it' zone.",
            "no_entry_points",
        )

    return graph, entry_points, targets, analysis_limits(node_count)
