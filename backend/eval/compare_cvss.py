"""Compare severity-ranked remediation against graph-ranked remediation.

The question this answers: if you fix the three highest-CVSS findings — the
way a conventional vulnerability programme would — how many attacker paths
do you actually close, versus fixing the three the attack graph picks?

Both plans are measured with the same ``score_action`` on the same baseline,
so the two path counts are directly comparable.
"""

from __future__ import annotations

import networkx as nx

from data.cve_lookup import get_cvss_score
from graph.actions import (
    SCORING_MAX_DEPTH,
    SCORING_MAX_PATHS,
    apply_action,
    generate_candidate_actions,
    path_likelihood,
    working_copy,
)
from graph.path_analysis import find_attack_paths
from graph.prioritize import recommend_actions

TOP_N = 3


def rank_by_cvss(candidates: list[dict]) -> list[dict]:
    """Candidate actions ordered by raw CVE severity, ignoring the graph.

    Only patch actions carry a CVE, so this is the whole population a
    severity-driven programme can even see: segmentation and credential
    hygiene have no CVSS score and never surface on such a list. That blind
    spot is part of what the comparison is measuring.
    """
    patches = [a for a in candidates if a["kind"] == "patch"]
    return sorted(
        patches,
        key=lambda a: (get_cvss_score(a["exploit"]), -a["cost"]),
        reverse=True,
    )


def _cumulative_effect(
    graph: nx.DiGraph, actions: list[dict], baseline: list[dict]
) -> tuple[int, float]:
    """Paths killed and attacker likelihood removed by applying ``actions``.

    Applied to one working copy rather than scored individually, so
    overlapping actions cannot each claim the same path.

    Both figures are returned because either one alone is misleading here.
    Every CVE edge keeps plain network reachability as a fallback, so
    patching demotes an edge but never deletes it — measured on paths cut
    alone, *every* patch scores exactly zero and a severity-ranked plan looks
    worthless by construction. Likelihood removed is where patching shows up.
    """
    working = working_copy(graph)
    for action in actions:
        apply_action(working, action)

    cut = 0
    likelihood_removed = 0.0
    for path in baseline:
        before = path["likelihood"]
        after = path_likelihood(working, path["nodes"])
        if after is None:
            cut += 1
            likelihood_removed += before
        elif after < before:
            likelihood_removed += before - after

    return cut, round(likelihood_removed, 4)


def compare(
    topology: dict,
    graph: nx.DiGraph,
    entry_points: list[str],
    targets: list[str],
    budget: int = 12,
    top_n: int = TOP_N,
    max_depth: int = SCORING_MAX_DEPTH,
    max_paths: int = SCORING_MAX_PATHS,
) -> dict:
    """Run both selection strategies and return a slide-ready report."""
    candidates = generate_candidate_actions(graph, topology)
    baseline = find_attack_paths(
        graph, entry_points, targets, max_depth=max_depth, max_paths=max_paths
    )

    cvss_picks = rank_by_cvss(candidates)[:top_n]
    greedy_picks_raw = recommend_actions(
        graph, candidates, entry_points, targets, budget, max_depth, max_paths
    )[:top_n]
    greedy_picks = [
        next(a for a in candidates if a["id"] == rec["id"]) for rec in greedy_picks_raw
    ]

    cvss_cut, cvss_risk = _cumulative_effect(graph, cvss_picks, baseline)
    greedy_cut, greedy_risk = _cumulative_effect(graph, greedy_picks, baseline)

    def describe(action):
        entry = {
            "action": action["action"],
            "kind": action["kind"],
            "cost": action["cost"],
        }
        if action["kind"] == "patch":
            entry["cvss"] = get_cvss_score(action["exploit"])
        return entry

    total = len(baseline)
    improvement = (
        None if cvss_cut == 0 else round((greedy_cut - cvss_cut) / cvss_cut * 100, 1)
    )

    return {
        "topology_scale": topology.get("scale", "custom"),
        "nodes": graph.number_of_nodes(),
        "edges": graph.number_of_edges(),
        "baseline_paths": total,
        "top_n": top_n,
        "budget": budget,
        "cvss_first": {
            "label": "CVSS-first (patch highest severity)",
            "actions": [describe(a) for a in cvss_picks],
            "total_cost": sum(a["cost"] for a in cvss_picks),
            "paths_cut": cvss_cut,
            "pct_of_paths": round(cvss_cut / total * 100, 1) if total else 0.0,
            "likelihood_removed": cvss_risk,
        },
        "graph_greedy": {
            "label": "Attack-path greedy",
            "actions": [describe(a) for a in greedy_picks],
            "total_cost": sum(a["cost"] for a in greedy_picks),
            "paths_cut": greedy_cut,
            "pct_of_paths": round(greedy_cut / total * 100, 1) if total else 0.0,
            "likelihood_removed": greedy_risk,
        },
        "improvement_pct": improvement,
        "absolute_gain": greedy_cut - cvss_cut,
        "risk_gain": round(greedy_risk - cvss_risk, 4),
        # Stated up front so the headline number is never read as "patching
        # achieves nothing" — see _cumulative_effect for why patches cannot
        # cut a path in this model.
        "caveat": (
            "Patching demotes an edge to plain network reachability rather than "
            "deleting it, so a patch-only plan cuts no complete path by "
            "construction. Compare the risk-removed column for its real effect."
        ),
    }


def format_report(report: dict) -> str:
    """Render the comparison as fixed-width text that drops into a slide."""
    cvss = report["cvss_first"]
    greedy = report["graph_greedy"]
    width = 64

    # Deliberately ASCII-only: this gets pasted into slides and piped through
    # consoles that are not UTF-8.
    lines = [
        "=" * width,
        f"  REMEDIATION STRATEGY COMPARISON - {report['topology_scale']} topology",
        f"  {report['nodes']} hosts, {report['edges']} transitions, "
        f"{report['baseline_paths']} attack paths",
        "=" * width,
        "",
    ]

    for plan in (cvss, greedy):
        lines.append(f"  {plan['label']}  (top {report['top_n']}, cost {plan['total_cost']})")
        for i, action in enumerate(plan["actions"], start=1):
            severity = f"  [CVSS {action['cvss']}]" if "cvss" in action else ""
            lines.append(f"    {i}. {action['action']}{severity}")
        if not plan["actions"]:
            lines.append("    (no actions available)")
        lines.append(
            f"    -> paths cut:   {plan['paths_cut']:>5} of {report['baseline_paths']} "
            f"({plan['pct_of_paths']}%)"
        )
        lines.append(f"    -> risk removed: {plan['likelihood_removed']:>8}")
        lines.append("")

    if report["improvement_pct"] is None:
        verdict = (
            f"  Severity ranking cut no complete path; the graph plan cut "
            f"{greedy['paths_cut']}."
        )
    else:
        verdict = (
            f"  Attack-path greedy cuts {report['absolute_gain']} more paths "
            f"({report['improvement_pct']:+}%) for comparable effort."
        )

    lines += [
        "-" * width,
        verdict,
        f"  Risk removed: {cvss['likelihood_removed']} vs {greedy['likelihood_removed']} "
        f"(+{report['risk_gain']}).",
        "",
        "  Note: patching lowers path likelihood but leaves network",
        "  reachability, so a patch-only plan cuts no path outright.",
        "=" * width,
    ]
    return "\n".join(lines)


if __name__ == "__main__":
    import json
    import sys

    from graph.graph_builder import build_graph, get_entry_points, get_targets
    from synthetic_topology import generate_synthetic_topology

    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    as_json = "--json" in sys.argv

    scale = args[0] if args else "medium"
    budget = int(args[1]) if len(args) > 1 else 12

    topology = generate_synthetic_topology(scale)
    graph = build_graph(topology)
    report = compare(
        topology, graph, get_entry_points(graph), get_targets(graph), budget=budget
    )

    print(json.dumps(report, indent=2) if as_json else format_report(report))
