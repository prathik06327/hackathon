"""Greedy selection of a hardening work order under a cost budget."""

from __future__ import annotations

import networkx as nx

from graph.actions import (
    SCORING_MAX_DEPTH,
    SCORING_MAX_PATHS,
    apply_action,
    generate_candidate_actions,
    path_likelihood,
    residual_shortest_path,
    score_action,
    working_copy,
)
from graph.path_analysis import find_attack_paths

APPROX_BOUND = (
    "greedy approximation, within 1-1/e (~63%) of optimal for submodular coverage"
)


def recommend_actions(
    graph: nx.DiGraph,
    candidate_actions: list[dict],
    entry_points: list[str],
    targets: list[str],
    budget: int,
    max_depth: int = SCORING_MAX_DEPTH,
    max_paths: int = SCORING_MAX_PATHS,
) -> list[dict]:
    """Pick the best affordable set of actions, greedily.

    Each round scores every remaining affordable candidate against the graph
    as it stands *after* the actions already chosen, takes the best, applies
    it, and charges its cost to the budget. Re-scoring each round is what
    makes the selection submodular-aware: once one action has cut a set of
    paths, a second action covering the same paths is correctly worth less.

    Returns recommendations in the shape from /shared/schema.md, with the
    marginal ``paths_cut`` for each action plus a running cumulative total.
    """
    working = working_copy(graph)
    remaining = list(candidate_actions)
    original_baseline = find_attack_paths(
        graph, entry_points, targets, max_depth=max_depth, max_paths=max_paths
    )

    recommendations: list[dict] = []
    spent = 0
    previous_cumulative = 0

    while remaining and spent < budget:
        affordable = [a for a in remaining if a["cost"] <= budget - spent]
        if not affordable:
            break

        # Marginal value is measured against the current working graph, so
        # paths already cut by an earlier pick cannot be claimed twice.
        current_baseline = find_attack_paths(
            working, entry_points, targets, max_depth=max_depth, max_paths=max_paths
        )
        if not current_baseline:
            break

        scored = [
            (score_action(working, action, entry_points, targets, current_baseline), action)
            for action in affordable
        ]
        best_result, best_action = max(scored, key=lambda pair: pair[0]["score"])

        # Nothing left that moves the needle; stop rather than pad the list.
        if best_result["score"] <= 0:
            break

        # Record what the action actually does to the graph. Only firewalls
        # delete edges outright; patching and credential rotation usually
        # demote an edge to the attacker's next-best option instead. The UI
        # has to tell these apart or it will animate away edges that still
        # exist.
        before_likelihood = {
            (src, dst): data["likelihood"] for src, dst, data in working.edges(data=True)
        }

        apply_action(working, best_action)
        remaining.remove(best_action)
        spent += best_action["cost"]

        after_edges = set(working.edges())
        removed_edges = [
            [src, dst] for (src, dst) in before_likelihood if (src, dst) not in after_edges
        ]
        downweighted_edges = [
            [src, dst]
            for (src, dst) in after_edges
            if (src, dst) in before_likelihood
            and working.edges[src, dst]["likelihood"] < before_likelihood[(src, dst)]
        ]

        cumulative_cut = sum(
            1
            for path in original_baseline
            if path_likelihood(working, path["nodes"]) is None
        )
        # Report the marginal cut against the *original* baseline, so the
        # per-action numbers sum to the cumulative total. Scoring still uses
        # the current graph, which is what keeps the greedy submodular; but
        # mixing the two denominators in the output made the UI unreadable.
        marginal_cut = cumulative_cut - previous_cumulative
        previous_cumulative = cumulative_cut

        recommendations.append(
            {
                "action": best_action["action"],
                "cost": best_action["cost"],
                "paths_cut": marginal_cut,
                "residual_shortest_path": residual_shortest_path(
                    working, entry_points, targets
                ),
                "approx_bound": APPROX_BOUND,
                # Extras beyond the schema shape, for the UI.
                "id": best_action["id"],
                "kind": best_action["kind"],
                "score": best_result["score"],
                # An action can be worth taking without deleting a path
                # outright — patching usually just makes the remaining paths
                # less likely. Without this the UI shows "0 paths cut" and
                # the recommendation looks pointless.
                "likelihood_removed": best_result["likelihood_removed"],
                "affected_edges": [list(edge) for edge in best_action["affected_edges"]],
                "removed_edges": removed_edges,
                "downweighted_edges": downweighted_edges,
                "cumulative_paths_cut": cumulative_cut,
                "budget_spent": spent,
            }
        )

    return recommendations


def build_work_order(
    graph: nx.DiGraph,
    topology: dict,
    entry_points: list[str],
    targets: list[str],
    budget: int,
    max_depth: int = SCORING_MAX_DEPTH,
    max_paths: int = SCORING_MAX_PATHS,
) -> dict:
    """Generate candidates, rank them greedily, and summarise the result."""
    candidates = generate_candidate_actions(graph, topology)
    recommendations = recommend_actions(
        graph, candidates, entry_points, targets, budget, max_depth, max_paths
    )
    baseline = find_attack_paths(
        graph, entry_points, targets, max_depth=max_depth, max_paths=max_paths
    )

    return {
        "recommendations": recommendations,
        "budget": budget,
        "budget_spent": recommendations[-1]["budget_spent"] if recommendations else 0,
        "candidates_considered": len(candidates),
        "original_path_count": len(baseline),
        "paths_eliminated": (
            recommendations[-1]["cumulative_paths_cut"] if recommendations else 0
        ),
    }


if __name__ == "__main__":
    import sys
    import time

    from graph.graph_builder import build_graph, get_entry_points, get_targets
    from synthetic_topology import generate_synthetic_topology

    scale = sys.argv[1] if len(sys.argv) > 1 else "medium"
    budget = int(sys.argv[2]) if len(sys.argv) > 2 else 12

    topology = generate_synthetic_topology(scale)
    graph = build_graph(topology)
    entries, targets = get_entry_points(graph), get_targets(graph)

    started = time.perf_counter()
    result = build_work_order(graph, topology, entries, targets, budget)
    elapsed = time.perf_counter() - started

    print(
        f"scale={scale} budget={budget} edges={graph.number_of_edges()} "
        f"candidates={result['candidates_considered']}"
    )
    print(f"computed in {elapsed:.2f}s")
    print(
        f"eliminated {result['paths_eliminated']}/{result['original_path_count']} paths "
        f"for {result['budget_spent']}/{budget} budget\n"
    )
    for i, rec in enumerate(result["recommendations"], start=1):
        print(f"  {i}. {rec['action']}")
        print(
            f"     cost={rec['cost']} paths_cut={rec['paths_cut']} "
            f"residual_shortest={rec['residual_shortest_path']} "
            f"cumulative_cut={rec['cumulative_paths_cut']}"
        )
