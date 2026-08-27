"""Candidate hardening actions and their effect on the attack graph."""

from __future__ import annotations

import networkx as nx

from graph.path_analysis import find_attack_paths

# Rough patch difficulty by zone. Patching a mail server is a Tuesday;
# patching a field device needs a maintenance window and a safety case.
ZONE_PATCH_COST = {"it": 2, "dmz": 3, "supervisory": 4, "control": 7, "field": 8}
DEFAULT_PATCH_COST = 5

CREDENTIAL_ROTATION_COST = 2

# Segmentation cost by zone boundary. Filtering IT traffic is routine; the
# deeper the boundary the more process risk and change control it carries.
# control->field is the control loop itself — a PLC that cannot reach its
# actuator is a stopped plant — so it is priced as effectively off the table
# rather than offered as a cheap way to cut every path at once.
FIREWALL_COST_BY_BOUNDARY = {
    ("it", "it"): 3,
    ("it", "dmz"): 4,
    ("dmz", "dmz"): 4,
    ("dmz", "supervisory"): 5,
    ("supervisory", "supervisory"): 5,
    ("supervisory", "control"): 6,
    ("control", "control"): 8,
    ("control", "field"): 40,
    ("field", "field"): 40,
}
DEFAULT_FIREWALL_COST = 5

# Depth and path caps used when a baseline has to be computed here. Baseline
# and any re-enumeration MUST share these or the comparison is meaningless.
SCORING_MAX_DEPTH = 6
SCORING_MAX_PATHS = 400


def working_copy(graph: nx.DiGraph) -> nx.DiGraph:
    """Independent copy safe to mutate.

    ``DiGraph.copy`` gives fresh attribute dicts but shares the values inside
    them, so the ``alternatives`` list would still be shared with the
    original. Rebuilding just that list is enough, and much cheaper than a
    full deepcopy.
    """
    clone = graph.copy()
    for _, _, data in clone.edges(data=True):
        data["alternatives"] = [dict(alt) for alt in data["alternatives"]]
    return clone


def _edge_options(data: dict) -> list[dict]:
    """Every mechanism available on an edge, primary first."""
    return [{"exploit": data["exploit"], "likelihood": data["likelihood"]}] + data["alternatives"]


def _remove_exploit(graph: nx.DiGraph, src: str, dst: str, exploit: str) -> None:
    """Strip one exploit from an edge, promoting the next-best alternative.

    Removing a CVE does not necessarily remove the edge: the attacker may
    still have a second vulnerable service or plain network reachability to
    fall back on. The edge only disappears when nothing is left.
    """
    data = graph.get_edge_data(src, dst)
    if data is None:
        return

    remaining = [opt for opt in _edge_options(data) if opt["exploit"] != exploit]
    if not remaining:
        graph.remove_edge(src, dst)
        return

    best = max(remaining, key=lambda option: option["likelihood"])
    data["exploit"] = best["exploit"]
    data["likelihood"] = best["likelihood"]
    data["alternatives"] = [opt for opt in remaining if opt is not best]


def apply_action(graph: nx.DiGraph, action: dict) -> None:
    """Apply an action's effect to ``graph`` in place."""
    if action["kind"] == "firewall":
        # No packets cross the boundary, so every mechanism dies with it —
        # including credential reuse, which still needs a network path.
        for src, dst in action["affected_edges"]:
            if graph.has_edge(src, dst):
                graph.remove_edge(src, dst)
        return

    for src, dst in action["affected_edges"]:
        _remove_exploit(graph, src, dst, action["exploit"])


def generate_candidate_actions(graph: nx.DiGraph, topology: dict) -> list[dict]:
    """Every hardening action available against the current graph.

    One action is derived per edge, then actions that are really the same
    change are merged: patching a CVE on a host fixes it for every attacker
    who could reach it, and rotating a shared credential cuts both
    directions at once.

    Affected edges are resolved against *every* mechanism on an edge, not
    just the primary one. A CVE sitting behind a likelier exploit still gets
    patched, and a host firewall removes every edge into the host from the
    blocked zone regardless of how the attacker was going to use it.
    """
    actions: dict[tuple, dict] = {}

    def register(key, action):
        return actions.setdefault(key, action)

    for src, dst, data in graph.edges(data=True):
        dst_zone = graph.nodes[dst]["zone"]
        src_zone = graph.nodes[src]["zone"]

        for option in _edge_options(data):
            exploit = option["exploit"]

            if exploit == "credential_reuse":
                pair = tuple(sorted([src, dst]))
                register(
                    ("rotate", pair),
                    {
                        "id": f"rotate:{pair[0]}:{pair[1]}",
                        "kind": "rotate_credential",
                        "exploit": "credential_reuse",
                        "action": f"Rotate credential between {pair[0]} and {pair[1]}",
                        "cost": CREDENTIAL_ROTATION_COST,
                        "affected_edges": [],
                    },
                )

            elif exploit == "network_flow":
                register(
                    ("firewall", src_zone, dst_zone, dst),
                    {
                        "id": f"firewall:{src_zone}:{dst_zone}:{dst}",
                        "kind": "firewall",
                        "exploit": "network_flow",
                        "action": f"Add firewall rule blocking {src_zone}->{dst_zone} at {dst}",
                        "cost": FIREWALL_COST_BY_BOUNDARY.get(
                            (src_zone, dst_zone), DEFAULT_FIREWALL_COST
                        ),
                        "affected_edges": [],
                        "blocked_zone_pair": [src_zone, dst_zone],
                        "protected_node": dst,
                    },
                )

            else:
                register(
                    ("patch", exploit, dst),
                    {
                        "id": f"patch:{exploit}:{dst}",
                        "kind": "patch",
                        "exploit": exploit,
                        "action": f"Patch {exploit} on {dst}",
                        "cost": ZONE_PATCH_COST.get(dst_zone, DEFAULT_PATCH_COST),
                        "affected_edges": [],
                    },
                )

    # Second pass: attribute every edge each action actually touches.
    for src, dst, data in graph.edges(data=True):
        exploits = {option["exploit"] for option in _edge_options(data)}
        pair = tuple(sorted([src, dst]))
        src_zone = graph.nodes[src]["zone"]
        dst_zone = graph.nodes[dst]["zone"]

        for key, action in actions.items():
            if key[0] == "patch" and key[1] in exploits and key[2] == dst:
                action["affected_edges"].append((src, dst))
            elif key[0] == "rotate" and key[1] == pair and "credential_reuse" in exploits:
                action["affected_edges"].append((src, dst))
            elif (
                key[0] == "firewall"
                and key[1] == src_zone
                and key[2] == dst_zone
                and key[3] == dst
            ):
                action["affected_edges"].append((src, dst))

    return list(actions.values())


def path_likelihood(graph: nx.DiGraph, nodes: list[str]) -> float | None:
    """Likelihood of walking ``nodes`` in ``graph``, or None if it is broken."""
    likelihood = 1.0
    for src, dst in zip(nodes, nodes[1:]):
        data = graph.get_edge_data(src, dst)
        if data is None:
            return None
        likelihood *= data["likelihood"]
    return likelihood


def residual_shortest_path(
    graph: nx.DiGraph, entry_points: list[str], targets: list[str]
) -> int | None:
    """Fewest hops from any entry point to any target, or None if unreachable.

    Uses a plain shortest-path search rather than enumeration, so it is exact
    and unaffected by any path-count cap.
    """
    best = None
    for entry in entry_points:
        if entry not in graph:
            continue
        lengths = nx.single_source_shortest_path_length(graph, entry)
        for target in targets:
            hops = lengths.get(target)
            if hops is not None and (best is None or hops < best):
                best = hops
    return best


def score_action(
    graph: nx.DiGraph,
    action: dict,
    entry_points: list[str],
    targets: list[str],
    baseline_paths: list[dict] | None = None,
    max_depth: int = SCORING_MAX_DEPTH,
    max_paths: int = SCORING_MAX_PATHS,
) -> dict:
    """Value-for-money of one action, plus the figures the UI needs.

    Copies the graph, applies the action, and re-evaluates every baseline
    path against the result. Score is total attacker likelihood removed,
    divided by cost — so an action is worth more for cutting many paths, for
    cutting *likely* paths, and for being cheap.

    Two deliberate departures from a naive "count the paths that disappear"
    scoring, both of which it reduces to when an action only ever deletes
    paths:

    * Patching rarely deletes a path — it demotes an edge to whatever the
      attacker's next-best option is. Scoring only on deleted paths made
      every patch worth exactly zero, so the score credits likelihood
      *reduction* on surviving paths too.
    * Baseline paths are re-evaluated directly against the modified graph
      rather than being diffed against a second enumeration. Two truncated
      enumerations are different samples, so diffing them reported paths as
      cut when they had merely fallen outside the cap.
    """
    if baseline_paths is None:
        baseline_paths = find_attack_paths(
            graph, entry_points, targets, max_depth=max_depth, max_paths=max_paths
        )

    candidate = working_copy(graph)
    apply_action(candidate, action)

    cut_likelihoods = []
    likelihood_removed = 0.0
    for path in baseline_paths:
        before = path["likelihood"]
        after = path_likelihood(candidate, path["nodes"])
        if after is None:
            cut_likelihoods.append(before)
            likelihood_removed += before
        elif after < before:
            likelihood_removed += before - after

    avg_cut = sum(cut_likelihoods) / len(cut_likelihoods) if cut_likelihoods else 0.0
    cost = max(action["cost"], 1)

    return {
        "score": round(likelihood_removed / cost, 6),
        "paths_cut": len(cut_likelihoods),
        "avg_cut_likelihood": round(avg_cut, 6),
        "likelihood_removed": round(likelihood_removed, 6),
        "residual_paths": len(baseline_paths) - len(cut_likelihoods),
        "residual_shortest_path": residual_shortest_path(candidate, entry_points, targets),
    }


if __name__ == "__main__":
    import sys
    import time

    from graph.graph_builder import build_graph, get_entry_points, get_targets
    from synthetic_topology import generate_synthetic_topology

    scale = sys.argv[1] if len(sys.argv) > 1 else "medium"
    graph = build_graph(generate_synthetic_topology(scale))
    entries, targets = get_entry_points(graph), get_targets(graph)

    candidates = generate_candidate_actions(graph, {})
    kinds: dict[str, int] = {}
    for action in candidates:
        kinds[action["kind"]] = kinds.get(action["kind"], 0) + 1

    print(f"scale={scale} edges={graph.number_of_edges()} candidates={len(candidates)} {kinds}")

    started = time.perf_counter()
    baseline = find_attack_paths(
        graph, entries, targets, max_depth=SCORING_MAX_DEPTH, max_paths=SCORING_MAX_PATHS
    )
    scored = [(score_action(graph, a, entries, targets, baseline), a) for a in candidates]
    elapsed = time.perf_counter() - started

    print(f"baseline paths={len(baseline)}  scored {len(candidates)} candidates in {elapsed:.2f}s")

    by_kind: dict[str, float] = {}
    for result, action in scored:
        by_kind[action["kind"]] = max(by_kind.get(action["kind"], 0.0), result["score"])
    print(f"best score per kind: { {k: round(v, 4) for k, v in by_kind.items()} }")

    scored.sort(key=lambda pair: pair[0]["score"], reverse=True)
    print("\ntop 6 actions:")
    for result, action in scored[:6]:
        print(
            f"  score={result['score']:<9} cost={action['cost']} "
            f"cut={result['paths_cut']:<4} residual_shortest={result['residual_shortest_path']}"
            f"  {action['action']}"
        )
