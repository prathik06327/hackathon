"""Generate Purdue-model ICS topologies matching /shared/schema.md.

Output is randomised but seeded, so the same ``(scale, seed)`` pair always
produces the same network — demos stay reproducible.
"""

from __future__ import annotations

import random

from data.cve_lookup import cve_ids_by_category, get_exploit_likelihood

DEFAULT_SEED = 1337

# Host counts per zone. IT and control scale hardest, since those are the
# zones that actually grow in a real plant; DMZ, supervisory and field stay
# comparatively fixed.
SCALE_PROFILES = {
    "small": {"it": 3, "dmz": 2, "supervisory": 2, "control": 2, "field": 1},
    "medium": {"it": 9, "dmz": 3, "supervisory": 4, "control": 7, "field": 2},
    "large": {"it": 20, "dmz": 4, "supervisory": 5, "control": 18, "field": 3},
}

# Role templates: which services a host runs, and which CVE categories may
# plausibly land on each service.
ROLE_TEMPLATES = {
    "mail": [
        ("SMTP", 25, ["os_patch"]),
        ("Webmail", 443, ["os_patch", "remote_access"]),
    ],
    "workstation": [
        ("RDP", 3389, ["remote_access"]),
        ("SMB", 445, ["os_patch"]),
    ],
    "vpn": [("VPN Gateway", 443, ["network_device"])],
    "historian": [
        ("Historian Web API", 8080, ["historian", "web_hmi"]),
        ("SQL", 1433, ["historian"]),
    ],
    "jump": [
        ("SSH", 22, ["remote_access"]),
        ("RDP", 3389, ["remote_access"]),
    ],
    "hmi": [
        ("Web HMI", 80, ["web_hmi", "default_credentials"]),
        ("VNC", 5900, ["remote_access"]),
    ],
    "engineering": [
        ("RDP", 3389, ["remote_access"]),
        ("Engineering Suite", 2222, ["engineering_software"]),
    ],
    "plc": [
        ("Modbus TCP", 502, ["protocol", "plc_firmware"]),
        ("OPC UA", 4840, ["protocol"]),
    ],
    "actuator": [("4-20mA control loop", None, ["plc_firmware"])],
}

# How likely a given service is to carry a known CVE at all. Field gear is
# rarely scanned and rarely patched; IT is patched but heavily exposed.
ZONE_CVE_RATE = {
    "it": 0.5,
    "dmz": 0.55,
    "supervisory": 0.6,
    "control": 0.5,
    "field": 0.3,
}


def _zone_roles(zone: str, count: int) -> list[str]:
    """Assign concrete host roles to the ``count`` hosts in ``zone``."""
    if zone == "it":
        # One mail server is the internet-facing foothold; a VPN concentrator
        # appears once the estate is big enough to have one.
        roles = ["mail"]
        if count >= 5:
            roles.append("vpn")
        return roles + ["workstation"] * (count - len(roles))

    if zone == "dmz":
        roles = ["historian", "jump"]
        return roles + ["historian"] * (count - len(roles))

    if zone == "supervisory":
        roles = ["hmi", "engineering"]
        extra = count - len(roles)
        # Extra supervisory hosts alternate between the two roles.
        return roles + [("hmi", "engineering")[i % 2] for i in range(extra)]

    if zone == "control":
        return ["plc"] * count

    return ["actuator"] * count


def _node_id(zone: str, role: str, index: int) -> str:
    prefix = {"it": "it", "dmz": "dmz", "supervisory": "sup", "control": "ctl", "field": "fld"}[zone]
    return f"{prefix}-{role}-{index:02d}"


def _build_services(rng: random.Random, zone: str, role: str) -> list[dict]:
    """Instantiate a role's services, attaching CVEs at the zone's rate."""
    services = []
    for name, port, categories in ROLE_TEMPLATES[role]:
        cve = None
        if rng.random() < ZONE_CVE_RATE[zone]:
            candidates = [
                candidate
                for category in categories
                for candidate in cve_ids_by_category(category)
            ]
            if candidates:
                # Weight the draw by exploitability so the easy, noisy
                # vulnerabilities show up more often than the exotic ones.
                weights = [get_exploit_likelihood(c) for c in candidates]
                cve = rng.choices(candidates, weights=weights, k=1)[0]
        services.append({"name": name, "port": port, "cve": cve})
    return services


def _assign_shared_credentials(rng: random.Random, nodes: list[dict]) -> None:
    """Wire up reused-credential pairs, in place and symmetrically.

    Two patterns, both drawn from how real plants actually go wrong: a
    domain admin account reused between IT and the DMZ jump host, and a
    single shared engineering login across supervisory and control.
    """
    by_zone: dict[str, list[dict]] = {}
    for node in nodes:
        by_zone.setdefault(node["zone"], []).append(node)

    def link(a: dict, b: dict) -> None:
        if a["id"] == b["id"]:
            return
        if b["id"] not in a["credentials_shared_with"]:
            a["credentials_shared_with"].append(b["id"])
        if a["id"] not in b["credentials_shared_with"]:
            b["credentials_shared_with"].append(a["id"])

    it_hosts = by_zone.get("it", [])
    jump_hosts = [n for n in by_zone.get("dmz", []) if "jump" in n["id"]]
    if it_hosts and jump_hosts:
        link(rng.choice(it_hosts), rng.choice(jump_hosts))

    eng_hosts = [n for n in by_zone.get("supervisory", []) if "engineering" in n["id"]]
    control_hosts = by_zone.get("control", [])
    if eng_hosts and control_hosts:
        engineer = rng.choice(eng_hosts)
        # A shared engineering login usually reaches several PLCs at once.
        for plc in rng.sample(control_hosts, k=min(2, len(control_hosts))):
            link(engineer, plc)

    # On larger estates, workstation local-admin reuse is near-universal.
    workstations = [n for n in it_hosts if "workstation" in n["id"]]
    if len(workstations) >= 4:
        for pair in rng.sample(workstations, k=4 if len(workstations) >= 4 else 0):
            link(workstations[0], pair)


def generate_synthetic_topology(scale: str = "medium", seed: int = DEFAULT_SEED) -> dict:
    """Build a Purdue-model ICS topology at the requested ``scale``.

    ``scale`` is one of ``small`` (~10 hosts), ``medium`` (~25) or ``large``
    (~50). The result matches the topology shape in /shared/schema.md, plus
    two optional keys the analysis layer uses: ``is_entry_point`` on hosts an
    attacker can start from, and a top-level ``firewall_rules`` list.
    """
    if scale not in SCALE_PROFILES:
        raise ValueError(
            f"unknown scale {scale!r}; expected one of {sorted(SCALE_PROFILES)}"
        )

    rng = random.Random(f"{seed}:{scale}")
    profile = SCALE_PROFILES[scale]
    nodes: list[dict] = []

    for zone in ["it", "dmz", "supervisory", "control", "field"]:
        for index, role in enumerate(_zone_roles(zone, profile[zone]), start=1):
            node = {
                "id": _node_id(zone, role, index),
                "zone": zone,
                "services": _build_services(rng, zone, role),
                "credentials_shared_with": [],
                "is_target": zone == "field",
            }
            if role == "mail":
                # The internet-facing host is where an external attacker lands.
                node["is_entry_point"] = True
            nodes.append(node)

    _assign_shared_credentials(rng, nodes)

    return {
        "scale": scale,
        "seed": seed,
        "nodes": nodes,
        # No segmentation by default, so the generated network has live paths
        # to its targets. Add {"from_zone", "to_zone", "action": "deny"} here
        # to model a firewall and watch the paths disappear.
        "firewall_rules": [],
    }


if __name__ == "__main__":
    for scale_name in SCALE_PROFILES:
        topology = generate_synthetic_topology(scale_name)
        counts: dict[str, int] = {}
        cve_count = 0
        cred_links = 0
        for node in topology["nodes"]:
            counts[node["zone"]] = counts.get(node["zone"], 0) + 1
            cve_count += sum(1 for s in node["services"] if s["cve"])
            cred_links += len(node["credentials_shared_with"])
        zones = "  ".join(f"{zone}={counts.get(zone, 0)}" for zone in SCALE_PROFILES["small"])
        print(
            f"{scale_name:<7} nodes={len(topology['nodes']):<3} {zones}"
            f"  cves={cve_count}  cred-links={cred_links // 2}"
        )
