"""Enumerate and score attacker paths through the attack graph."""

from __future__ import annotations

from itertools import islice

import networkx as nx

# all_simple_paths is exponential in the worst case, and a flat 50-host plant
# network is close to that worst case. Enumeration stops here so a demo can
# never hang; raise it if you would rather wait for exhaustive results.
DEFAULT_MAX_PATHS = 2000


def score_path(graph: nx.DiGraph, path: list[str]) -> float:
    """Probability an attacker walks the whole path, as the product of hops.

    Each edge weight is the chance of that single transition succeeding, so
    the joint likelihood multiplies. Longer paths score lower, which is the
    intent: more hops mean more chances to fail or be caught.
    """
    likelihood = 1.0
    for src, dst in zip(path, path[1:]):
        likelihood *= graph.edges[src, dst]["likelihood"]
    return likelihood


def relevant_subgraph(
    graph: nx.DiGraph, entry_points: list[str], targets: list[str]
) -> nx.DiGraph:
    """Restrict the graph to nodes that can lie on an entry-to-target path.

    A node only matters if an attacker can reach it *and* it can reach a
    target. Everything else is a dead end that ``all_simple_paths`` would
    still walk into and back out of, repeatedly, at every depth.

    This is exact — no path is lost — and it is what stops enumeration from
    running away on a wide network whose targets are barely reachable. The
    path cap alone does not help there: it bounds paths *found*, not work
    done, so a search that finds nothing never trips it.
    """
    forward: set[str] = set()
    for entry in entry_points:
        if entry in graph:
            forward.add(entry)
            forward |= nx.descendants(graph, entry)

    reverse = graph.reverse(copy=False)
    backward: set[str] = set()
    for target in targets:
        if target in graph:
            backward.add(target)
            backward |= nx.descendants(reverse, target)

    return graph.subgraph(forward & backward)


def _path_edges(graph: nx.DiGraph, path: list[str]) -> list[dict]:
    return [
        {
            "from": src,
            "to": dst,
            "exploit": graph.edges[src, dst]["exploit"],
            "likelihood": round(graph.edges[src, dst]["likelihood"], 4),
        }
        for src, dst in zip(path, path[1:])
    ]


def find_attack_paths(
    graph: nx.DiGraph,
    entry_points: list[str],
    targets: list[str],
    max_depth: int = 8,
    max_paths: int = DEFAULT_MAX_PATHS,
) -> list[dict]:
    """Every attacker path from an entry point to a target, likeliest first.

    ``max_depth`` caps path length in hops and is passed straight to
    ``networkx.all_simple_paths`` as its cutoff. ``max_paths`` bounds how many
    paths are enumerated in total, so a dense graph degrades into a partial
    answer instead of an unbounded search.
    """
    present = set(graph.nodes)
    entry_points = [n for n in entry_points if n in present]
    targets = [n for n in targets if n in present]

    # Drop dead-end regions before searching, then drop pairs with no route
    # at all. Both keep the enumeration from exploring ground that cannot
    # contain an answer.
    pruned = relevant_subgraph(graph, entry_points, targets)
    if pruned.number_of_nodes() == 0:
        return []

    # A subgraph view filters on every traversal, which costs more than it
    # saves when nothing was actually pruned. Keep the original graph in that
    # case, and materialise a real graph when the pruning was worthwhile.
    if pruned.number_of_nodes() < graph.number_of_nodes():
        pruned = nx.DiGraph(pruned)
    else:
        pruned = graph

    reachable_from = {
        entry: nx.descendants(pruned, entry) for entry in entry_points if entry in pruned
    }
    pairs = [
        (entry, target)
        for entry, reach in reachable_from.items()
        for target in targets
        if target != entry and target in reach
    ]
    if not pairs:
        return []

    graph = pruned
    paths: list[dict] = []
    # Enumerate shortest-first. all_simple_paths yields depth-first, so
    # capping its raw output fills the budget with long lateral wanderings
    # and never reaches the short, high-likelihood paths that matter. Walking
    # the cutoff upward costs a repeated search per level but means
    # truncation drops the least interesting paths rather than the best ones.
    for depth in range(1, max_depth + 1):
        for entry, target in pairs:
            remaining = max_paths - len(paths)
            if remaining <= 0:
                paths.sort(key=lambda p: p["likelihood"], reverse=True)
                return paths

            candidates = (
                path
                for path in nx.all_simple_paths(graph, entry, target, cutoff=depth)
                if len(path) - 1 == depth
            )
            for path in islice(candidates, remaining):
                paths.append(
                    {
                        "nodes": path,
                        "edges": _path_edges(graph, path),
                        "likelihood": round(score_path(graph, path), 6),
                        "length": depth,
                        "entry_point": entry,
                        "target": target,
                    }
                )

    paths.sort(key=lambda p: p["likelihood"], reverse=True)
    return paths


def get_reachable_targets(
    graph: nx.DiGraph,
    entry_points: list[str],
    targets: list[str],
) -> list[str]:
    """Which targets an attacker can reach at all, ignoring path length.

    Uses plain reachability rather than path enumeration, so this stays fast
    enough for a summary stat on any graph size.
    """
    present = set(graph.nodes)
    reached: set[str] = set()
    for entry in entry_points:
        if entry in present:
            reached |= nx.descendants(graph, entry)

    return [target for target in targets if target in reached]


def summarize(
    graph: nx.DiGraph,
    entry_points: list[str],
    targets: list[str],
    paths: list[dict],
) -> dict:
    """Headline numbers for the UI's summary bar."""
    reachable = get_reachable_targets(graph, entry_points, targets)
    return {
        "total_paths": len(paths),
        "reachable_targets": len(reachable),
        "total_targets": len(targets),
        "reachable_target_ids": reachable,
        "entry_points": entry_points,
        "shortest_path_length": min((p["length"] for p in paths), default=None),
        "max_likelihood": max((p["likelihood"] for p in paths), default=0.0),
        "truncated": len(paths) >= DEFAULT_MAX_PATHS,
    }


if __name__ == "__main__":
    import sys
    import time

    from graph.graph_builder import build_graph, get_entry_points, get_targets
    from synthetic_topology import generate_synthetic_topology

    scale = sys.argv[1] if len(sys.argv) > 1 else "medium"
    graph = build_graph(generate_synthetic_topology(scale))
    entries, targets = get_entry_points(graph), get_targets(graph)

    started = time.perf_counter()
    paths = find_attack_paths(graph, entries, targets)
    elapsed = time.perf_counter() - started

    summary = summarize(graph, entries, targets, paths)
    print(f"scale={scale} nodes={graph.number_of_nodes()} edges={graph.number_of_edges()}")
    print(f"enumerated {summary['total_paths']} paths in {elapsed:.3f}s")
    print(f"reachable targets: {summary['reachable_targets']}/{summary['total_targets']}")
    print(f"shortest path: {summary['shortest_path_length']} hops")
    print(f"truncated: {summary['truncated']}")
    print("\ntop 5 paths by likelihood:")
    for path in paths[:5]:
        print(f"  p={path['likelihood']:.5f} ({path['length']} hops)  {' -> '.join(path['nodes'])}")
