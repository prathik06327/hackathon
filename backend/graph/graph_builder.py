"""Build an attack graph from a topology document.

Input is the shape documented in /shared/schema.md: a dict with a ``nodes``
list, each node carrying ``id``, ``zone``, ``services``,
``credentials_shared_with`` and ``is_target``. Two optional keys produced by
the synthetic generator are also honoured: ``is_entry_point`` on a node, and
a top-level ``firewall_rules`` list.

Output is a ``networkx.DiGraph``: every node is a host, every directed edge
is one attacker transition weighted by ``likelihood``.
"""

from __future__ import annotations

import json
from pathlib import Path

import networkx as nx

from data.cve_lookup import get_exploit_likelihood

# Purdue-style ordering, outermost (most exposed) first.
ZONE_ORDER = ["it", "dmz", "supervisory", "control", "field"]

# Standard Purdue adjacency: each zone may reach exactly one zone inward.
PURDUE_ADJACENCY = {
    "it": "dmz",
    "dmz": "supervisory",
    "supervisory": "control",
    "control": "field",
}

# A reused credential is the cheapest move an attacker has: no exploit, no
# crash risk, and it usually survives patching.
CREDENTIAL_REUSE_LIKELIHOOD = 0.8

# Plain reachability with no known vulnerability: the attacker still has to
# find something once they arrive.
NETWORK_FLOW_LIKELIHOOD = 0.3


def _blocked_pairs(topology: dict) -> set[tuple[str, str]]:
    """Zone pairs denied by a firewall rule in the topology."""
    blocked = set()
    for rule in topology.get("firewall_rules", []):
        denied = rule.get("action", "allow").lower() in {"deny", "block"} or rule.get("blocked")
        if denied:
            blocked.add((rule["from_zone"], rule["to_zone"]))
    return blocked


def build_edges_from_flows(topology: dict) -> list[dict]:
    """Network-flow edges implied by Purdue adjacency, minus firewall denies.

    Produces two kinds of reachability: lateral movement between hosts in the
    same zone (plant networks are typically flat inside a level), and one hop
    inward to the next zone. Movement back outward is not modelled — it does
    not bring an attacker closer to a target.

    A ``firewall_rules`` entry of ``{"from_zone", "to_zone", "action":
    "deny"}`` removes that zone pair, including same-zone rules that model
    micro-segmentation.
    """
    nodes = topology.get("nodes", [])
    blocked = _blocked_pairs(topology)

    by_zone: dict[str, list[dict]] = {}
    for node in nodes:
        by_zone.setdefault(node["zone"], []).append(node)

    edges = []
    for zone, members in by_zone.items():
        reachable_zones = []
        if (zone, zone) not in blocked:
            reachable_zones.append(zone)

        inward = PURDUE_ADJACENCY.get(zone)
        if inward and (zone, inward) not in blocked:
            reachable_zones.append(inward)

        for target_zone in reachable_zones:
            for src in members:
                for dst in by_zone.get(target_zone, []):
                    if src["id"] == dst["id"]:
                        continue
                    edges.append(
                        {
                            "from": src["id"],
                            "to": dst["id"],
                            "exploit": "network_flow",
                            "likelihood": NETWORK_FLOW_LIKELIHOOD,
                        }
                    )
    return edges


def _add_edge(graph: nx.DiGraph, src: str, dst: str, exploit: str, likelihood: float) -> None:
    """Add an attacker transition, keeping the strongest one per node pair.

    A ``DiGraph`` holds at most one edge per ordered pair, but two hosts can
    be joined by several exploits at once (a host may expose two vulnerable
    services). The likeliest becomes the edge; the rest are retained under
    ``alternatives`` so nothing is silently lost.
    """
    existing = graph.get_edge_data(src, dst)
    if existing is None:
        graph.add_edge(src, dst, exploit=exploit, likelihood=likelihood, alternatives=[])
        return

    candidate = {"exploit": exploit, "likelihood": likelihood}
    if likelihood > existing["likelihood"]:
        existing["alternatives"].append(
            {"exploit": existing["exploit"], "likelihood": existing["likelihood"]}
        )
        existing["exploit"] = exploit
        existing["likelihood"] = likelihood
    else:
        existing["alternatives"].append(candidate)


def build_graph(topology: dict) -> nx.DiGraph:
    """Build the attack graph for a topology document.

    Each edge represents the best move an attacker has between two hosts, so
    there is one edge per reachable pair: the highest-likelihood option wins
    and the others are recorded as alternatives. Three mechanisms compete:

    * a CVE on a service exposed by the destination host,
    * a credential shared between the two hosts, which ignores zone borders,
    * plain network reachability, when there is nothing known to exploit.
    """
    nodes = topology.get("nodes", [])
    graph = nx.DiGraph()

    for node in nodes:
        graph.add_node(
            node["id"],
            zone=node["zone"],
            services=node.get("services", []),
            is_target=node.get("is_target", False),
            is_entry_point=node.get("is_entry_point", False),
        )

    by_id = {node["id"]: node for node in nodes}

    # The reachability skeleton, then upgrade each reachable pair with any
    # exploit that beats plain network flow.
    for flow in build_edges_from_flows(topology):
        _add_edge(graph, flow["from"], flow["to"], flow["exploit"], flow["likelihood"])

        dst = by_id[flow["to"]]
        for service in dst.get("services", []):
            cve = service.get("cve")
            if cve:
                _add_edge(graph, flow["from"], flow["to"], cve, get_exploit_likelihood(cve))

    # Shared credentials ignore zone boundaries entirely — that is what makes
    # them dangerous, and why they get their own pass over the topology.
    for node in nodes:
        for peer in node.get("credentials_shared_with", []):
            if peer in by_id and peer != node["id"]:
                _add_edge(
                    graph,
                    node["id"],
                    peer,
                    "credential_reuse",
                    CREDENTIAL_REUSE_LIKELIHOOD,
                )

    return graph


def get_entry_points(graph: nx.DiGraph) -> list[str]:
    """Hosts an external attacker can start from.

    Prefers explicitly flagged entry points, falling back to the whole IT
    zone when a topology does not mark any.
    """
    flagged = [n for n, d in graph.nodes(data=True) if d.get("is_entry_point")]
    if flagged:
        return flagged
    return [n for n, d in graph.nodes(data=True) if d.get("zone") == "it"]


def get_targets(graph: nx.DiGraph) -> list[str]:
    """Hosts marked as high-value targets."""
    return [n for n, d in graph.nodes(data=True) if d.get("is_target")]


def graph_to_edge_list(graph: nx.DiGraph) -> list[dict]:
    """Serialise edges into the derived-edge shape from /shared/schema.md."""
    return [
        {
            "from": src,
            "to": dst,
            "exploit": data["exploit"],
            "likelihood": round(data["likelihood"], 4),
        }
        for src, dst, data in graph.edges(data=True)
    ]


def _load_sample_topology() -> dict:
    path = Path(__file__).resolve().parents[2] / "shared" / "sample_topology.json"
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


if __name__ == "__main__":
    import sys

    from synthetic_topology import generate_synthetic_topology

    # `python -m graph.graph_builder [sample|small|medium|large]`
    choice = sys.argv[1] if len(sys.argv) > 1 else "medium"
    if choice == "sample":
        topology = _load_sample_topology()
    else:
        topology = generate_synthetic_topology(choice)

    graph = build_graph(topology)
    entry_points = get_entry_points(graph)
    targets = get_targets(graph)

    print(f"topology: {choice}")
    print(f"nodes: {graph.number_of_nodes()}")
    print(f"edges: {graph.number_of_edges()}")
    print(f"entry points: {', '.join(entry_points) or '(none)'}")
    print(f"targets: {', '.join(targets) or '(none)'}")
    print()

    exploit_kinds: dict[str, int] = {}
    for _, _, data in graph.edges(data=True):
        kind = "cve" if data["exploit"].startswith("CVE-") else data["exploit"]
        exploit_kinds[kind] = exploit_kinds.get(kind, 0) + 1
    print("edges by mechanism:")
    for kind, count in sorted(exploit_kinds.items(), key=lambda kv: -kv[1]):
        print(f"  {kind}: {count}")
    print()

    # Full edge listing is only readable on the small topologies.
    if graph.number_of_edges() <= 40:
        for src, dst, data in sorted(graph.edges(data=True)):
            line = f"  {src} -> {dst}  [{data['exploit']}]  w={round(data['likelihood'], 4)}"
            if data["alternatives"]:
                alts = ", ".join(
                    f"{alt['exploit']} w={alt['likelihood']}" for alt in data["alternatives"]
                )
                line += f"  (also: {alts})"
            print(line)
