"""Lookup of exploitation likelihood by CVE id.

Backed by ``cve_lookup.json``, whose identifiers are invented for the demo
and do not map to real advisories. In a production tool this module is
where an EPSS or KEV feed would be plugged in instead.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

_LOOKUP_PATH = Path(__file__).with_name("cve_lookup.json")


@lru_cache(maxsize=1)
def _load() -> dict:
    with _LOOKUP_PATH.open(encoding="utf-8") as handle:
        return json.load(handle)


def get_exploit_likelihood(cve_id: str) -> float:
    """Return how easily ``cve_id`` can be exploited, on a 0-1 scale.

    Unknown or missing CVEs fall back to the table's default rather than
    zero: an unrecognised vulnerability is unproven, not harmless.
    """
    table = _load()
    default = table["default_likelihood"]
    if not cve_id:
        return default
    entry = table["cves"].get(cve_id)
    return entry["likelihood"] if entry else default


def get_cvss_score(cve_id: str) -> float:
    """CVSS-style base severity for ``cve_id``, on the usual 0-10 scale.

    Severity is deliberately not the same axis as
    :func:`get_exploit_likelihood`: a safety controller that accepts an
    unauthenticated stop command scores 9.8 while being hard to reach in
    practice. Keeping the two apart is what makes a severity-ranked
    remediation plan comparable against a graph-ranked one.
    """
    table = _load()
    if not cve_id:
        return table["default_cvss"]
    entry = table["cves"].get(cve_id)
    return entry["cvss"] if entry else table["default_cvss"]


def get_cve_details(cve_id: str) -> dict | None:
    """Full lookup record for ``cve_id``, or ``None`` if it is not listed."""
    return _load()["cves"].get(cve_id)


def all_cve_ids() -> list[str]:
    """Every CVE id in the table, ordered most exploitable first."""
    cves = _load()["cves"]
    return sorted(cves, key=lambda cve: cves[cve]["likelihood"], reverse=True)


def cve_ids_by_category(category: str) -> list[str]:
    """CVE ids in one category, ordered most exploitable first."""
    cves = _load()["cves"]
    return [cve for cve in all_cve_ids() if cves[cve]["category"] == category]
