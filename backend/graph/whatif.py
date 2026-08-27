"""Score a user-proposed action and compare it to the tool's own pick."""

from __future__ import annotations

import networkx as nx

from graph.actions import (
    SCORING_MAX_DEPTH,
    SCORING_MAX_PATHS,
    generate_candidate_actions,
    score_action,
)
from graph.path_analysis import find_attack_paths
from graph.prioritize import recommend_actions


class UnknownActionError(ValueError):
    """Raised when a proposed action has no counterpart in the graph."""


def resolve_action(candidates: list[dict], spec: dict) -> dict:
    """Find the candidate action matching a user's ``{kind, node, ...}`` spec.

    The UI picks a host and an action type from dropdowns; it has no way to
    work out which edges that would touch. Resolving the spec against the
    real candidate list here keeps that knowledge in one place, and means a
    what-if is scored as exactly the same object the recommender would rank.
    """
    kind = spec.get("kind")
    node = spec.get("node")

    if spec.get("id"):
        for action in candidates:
            if action["id"] == spec["id"]:
                return action
        raise UnknownActionError(f"No candidate action with id {spec['id']!r}.")

    if not kind or not node:
        raise UnknownActionError("An action needs at least 'kind' and 'node'.")

    matches = [a for a in candidates if a["kind"] == kind]

    if kind == "patch":
        matches = [a for a in matches if a["id"].endswith(f":{node}")]
        if spec.get("cve"):
            matches = [a for a in matches if a["exploit"] == spec["cve"]]
        if not matches:
            raise UnknownActionError(
                f"No patchable CVE on {node!r}"
                + (f" matching {spec['cve']!r}." if spec.get("cve") else ".")
            )
        # Without a named CVE, take the one worth most on this host.
        return max(matches, key=lambda a: len(a["affected_edges"]))

    if kind == "firewall":
        matches = [a for a in matches if a.get("protected_node") == node]
        if spec.get("from_zone"):
            matches = [a for a in matches if a["blocked_zone_pair"][0] == spec["from_zone"]]
        if not matches:
            raise UnknownActionError(f"No inbound traffic to firewall at {node!r}.")
        return max(matches, key=lambda a: len(a["affected_edges"]))

    if kind == "rotate_credential":
        matches = [a for a in matches if node in a["id"].split(":")]
        if spec.get("peer"):
            matches = [a for a in matches if spec["peer"] in a["id"].split(":")]
        if not matches:
            raise UnknownActionError(f"{node!r} shares no credential with another host.")
        return max(matches, key=lambda a: len(a["affected_edges"]))

    raise UnknownActionError(f"Unknown action kind {kind!r}.")


def evaluate_whatif(
    graph: nx.DiGraph,
    topology: dict,
    spec: dict,
    entry_points: list[str],
    targets: list[str],
    budget: int,
    max_depth: int = SCORING_MAX_DEPTH,
    max_paths: int = SCORING_MAX_PATHS,
) -> dict:
    """Score the proposed action against the current top recommendation.

    Both sides are measured on the same baseline and the same graph, so the
    two ``paths_cut`` figures are directly comparable — which is the only
    reason the side-by-side chart means anything.
    """
    candidates = generate_candidate_actions(graph, topology)
    proposed = resolve_action(candidates, spec)

    baseline = find_attack_paths(
        graph, entry_points, targets, max_depth=max_depth, max_paths=max_paths
    )
    proposed_result = score_action(
        graph, proposed, entry_points, targets, baseline, max_depth, max_paths
    )

    # The recommender's own first pick, scored on the identical baseline.
    top = recommend_actions(
        graph, candidates, entry_points, targets, budget, max_depth, max_paths
    )
    recommended_action = None
    recommended_result = None
    if top:
        recommended_action = next(a for a in candidates if a["id"] == top[0]["id"])
        recommended_result = score_action(
            graph, recommended_action, entry_points, targets, baseline, max_depth, max_paths
        )

    def block(action, result):
        if action is None or result is None:
            return None
        return {
            "id": action["id"],
            "kind": action["kind"],
            "action": action["action"],
            "cost": action["cost"],
            "paths_cut": result["paths_cut"],
            "score": result["score"],
            "likelihood_removed": result["likelihood_removed"],
            "residual_shortest_path": result["residual_shortest_path"],
        }

    proposed_block = block(proposed, proposed_result)
    recommended_block = block(recommended_action, recommended_result)

    comparison = None
    if recommended_block:
        best_cut = recommended_block["paths_cut"]
        comparison = {
            "matches_recommendation": proposed_block["id"] == recommended_block["id"],
            "paths_cut_delta": proposed_block["paths_cut"] - best_cut,
            "paths_cut_ratio": (
                round(proposed_block["paths_cut"] / best_cut, 4) if best_cut else None
            ),
        }

    return {
        "baseline_paths": len(baseline),
        "proposed": proposed_block,
        "recommended": recommended_block,
        "comparison": comparison,
    }
