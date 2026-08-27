"""Convert an Nmap XML export into our topology schema.

The XML is parsed directly with the standard library rather than through
``python-nmap``, which shells out to a locally installed ``nmap`` binary just
to read a file that is already on disk.

A scan tells you what is listening; it does not tell you what a host *is*,
which zone it belongs to, or which CVEs it carries. Everything past the raw
port list here is heuristic, and labelled as such in the output so an analyst
can see what was inferred rather than observed.
"""

from __future__ import annotations

import xml.etree.ElementTree as ET
from collections import Counter
from xml.etree.ElementTree import ParseError

from data.cve_lookup import cve_ids_by_category


class NmapParseError(ValueError):
    """Raised for XML that is malformed or carries no usable host data."""


# Port -> (zone vote, CVE category). Ports are the stronger signal: a device
# answering on 502 is a controller whatever its service banner claims.
PORT_PROFILE = {
    21: ("dmz", "historian"),
    22: ("dmz", "remote_access"),
    23: ("control", "remote_access"),
    25: ("it", "os_patch"),
    69: ("dmz", "network_device"),
    80: ("supervisory", "web_hmi"),
    102: ("control", "protocol"),
    139: ("it", "os_patch"),
    161: ("dmz", "network_device"),
    443: ("it", "os_patch"),
    445: ("it", "os_patch"),
    502: ("control", "protocol"),
    1433: ("dmz", "historian"),
    2222: ("supervisory", "engineering_software"),
    3389: ("it", "remote_access"),
    4840: ("control", "protocol"),
    5900: ("supervisory", "remote_access"),
    8080: ("dmz", "historian"),
    20000: ("control", "protocol"),
    44818: ("control", "plc_firmware"),
}

# Service-name fallbacks for hosts on non-standard ports.
SERVICE_PROFILE = {
    "ftp": ("dmz", "historian"),
    "ssh": ("dmz", "remote_access"),
    "telnet": ("control", "remote_access"),
    "smtp": ("it", "os_patch"),
    "http": ("supervisory", "web_hmi"),
    "https": ("it", "os_patch"),
    "microsoft-ds": ("it", "os_patch"),
    "netbios-ssn": ("it", "os_patch"),
    "ms-wbt-server": ("it", "remote_access"),
    "ms-sql-s": ("dmz", "historian"),
    "vnc": ("supervisory", "remote_access"),
    "modbus": ("control", "protocol"),
    "mbap": ("control", "protocol"),
    "ethernetip": ("control", "plc_firmware"),
    "dnp": ("control", "protocol"),
    "opcua": ("control", "protocol"),
    "iso-tsap": ("control", "protocol"),
    "snmp": ("dmz", "network_device"),
    "tftp": ("dmz", "network_device"),
}

ZONE_DEPTH = ["it", "dmz", "supervisory", "control", "field"]


def _profile(port: int, service: str) -> tuple[str | None, str | None]:
    """Zone vote and CVE category for one open port."""
    if port in PORT_PROFILE:
        return PORT_PROFILE[port]
    name = (service or "").lower()
    for key, profile in SERVICE_PROFILE.items():
        if key in name:
            return profile
    return None, None


def _cve_for_category(category: str | None) -> str | None:
    """Most exploitable CVE in a category.

    Deliberately deterministic — the same scan must always produce the same
    topology, or a demo cannot be repeated. This is a stand-in for real
    version-to-CVE matching, which a port scan alone cannot support.
    """
    if not category:
        return None
    candidates = cve_ids_by_category(category)
    return candidates[0] if candidates else None


def _host_id(address: str | None, hostname: str | None, index: int) -> str:
    if hostname:
        return hostname
    if address:
        return address
    return f"host-{index:02d}"


def _parse_ports(host: ET.Element) -> list[dict]:
    """Open ports on a host, as service dicts plus their zone votes."""
    services = []
    for port in host.iterfind("./ports/port"):
        state = port.find("state")
        if state is None or state.get("state") != "open":
            continue

        try:
            number = int(port.get("portid", ""))
        except ValueError:
            continue

        service_el = port.find("service")
        name = service_el.get("name", "unknown") if service_el is not None else "unknown"
        product = service_el.get("product") if service_el is not None else None

        zone_vote, category = _profile(number, name)
        services.append(
            {
                "name": product or name,
                "port": number,
                "cve": _cve_for_category(category),
                "_zone_vote": zone_vote,
            }
        )
    return services


def parse_nmap_xml(raw: bytes | str) -> dict:
    """Build a topology document from an Nmap XML export.

    Raises :class:`NmapParseError` for XML that will not parse or that
    contains no host with an open port — both of which are user-fixable input
    problems, not server faults.
    """
    if not raw or (isinstance(raw, (bytes, bytearray)) and not raw.strip()):
        raise NmapParseError("The uploaded file is empty.")

    try:
        root = ET.fromstring(raw)
    except ParseError as err:
        raise NmapParseError(f"Not valid XML: {err}") from err

    if root.tag != "nmaprun":
        raise NmapParseError(
            f"Expected an Nmap XML export (root element <nmaprun>), got <{root.tag}>."
        )

    hosts = root.findall("host")
    if not hosts:
        raise NmapParseError("The scan contains no hosts.")

    nodes = []
    for index, host in enumerate(hosts, start=1):
        status = host.find("status")
        if status is not None and status.get("state") == "down":
            continue

        address_el = host.find("./address[@addrtype='ipv4']") or host.find("address")
        address = address_el.get("addr") if address_el is not None else None
        hostname_el = host.find("./hostnames/hostname")
        hostname = hostname_el.get("name") if hostname_el is not None else None

        services = _parse_ports(host)
        if not services:
            # A host with no open port contributes no attack surface and no
            # zone evidence, so including it would only add noise.
            continue

        votes = Counter(s.pop("_zone_vote") for s in services if s["_zone_vote"])
        zone = votes.most_common(1)[0][0] if votes else "it"

        nodes.append(
            {
                "id": _host_id(address, hostname, index),
                "zone": zone,
                "services": services,
                "credentials_shared_with": [],
                "is_target": False,
                "ip": address,
            }
        )

    if not nodes:
        raise NmapParseError(
            "No host in the scan has an open port, so there is no attack surface to model."
        )

    _assign_roles(nodes)

    return {
        "scale": "nmap-import",
        "seed": 0,
        "nodes": nodes,
        "firewall_rules": [],
        "source": "nmap",
        "inferred": True,
    }


def _assign_roles(nodes: list[dict]) -> None:
    """Pick entry points and targets, in place.

    A scan carries no notion of "crown jewels", so the deepest zone observed
    is treated as the target set and the shallowest as the attacker's
    starting position. That is a guess; the UI marks the import as inferred
    so it can be corrected before the numbers are trusted.
    """
    present = [zone for zone in ZONE_DEPTH if any(n["zone"] == zone for n in nodes)]
    if not present:
        return

    deepest, shallowest = present[-1], present[0]

    for node in nodes:
        if node["zone"] == deepest:
            node["is_target"] = True
        if node["zone"] == shallowest:
            node["is_entry_point"] = True

    # With everything in one zone there is nothing to defend and nowhere to
    # attack from; keep the entry points and drop the targets so the caller
    # gets a clear "no targets" error rather than a nonsensical graph.
    if deepest == shallowest:
        for node in nodes:
            node["is_target"] = False
