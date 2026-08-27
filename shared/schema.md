# Attack Path Prioritization — Data Shapes

This document describes the three JSON shapes shared between the backend and frontend: **topology nodes** (the asset graph as discovered/modeled), **derived edges** (attack relationships computed from the topology), and **recommendations** (mitigation actions ranked by the prioritization engine).

## 1. Topology Node

Represents a single asset in the network, from IT down to the field level of the Purdue model.

| Field | Type | Description |
|---|---|---|
| `id` | string | Unique node identifier. |
| `zone` | enum | One of `it`, `dmz`, `supervisory`, `control`, `field`. |
| `services` | array of `{name, port, cve}` | Services running on the node. `name` is a string, `port` is an int, `cve` is a CVE id string or `null` if the service has no known associated CVE. |
| `credentials_shared_with` | array of string | Node ids that share credentials with this node (e.g. same local admin password, reused service account). |
| `is_target` | bool | `true` if this node is a high-value target (e.g. a field device that causes physical impact). |

### Example

```json
{
  "id": "engineering-workstation",
  "zone": "supervisory",
  "services": [
    { "name": "RDP", "port": 3389, "cve": null }
  ],
  "credentials_shared_with": ["jump-host"],
  "is_target": false
}
```

## 2. Derived Edge

Represents a directed attack relationship between two nodes, computed from the topology (not hand-authored). An edge exists if an attacker who controls `from` can reach or compromise `to`.

| Field | Type | Description |
|---|---|---|
| `from` | string | Source node id. |
| `to` | string | Destination node id. |
| `exploit` | string | The mechanism enabling the transition: a CVE id (e.g. `"CVE-2021-26855"`), the literal string `"credential_reuse"`, or the literal string `"network_flow"` (reachability with no additional exploit needed). |
| `likelihood` | float (0-1) | Estimated probability that an attacker who has compromised `from` successfully transitions to `to` via this exploit. |

### Example

```json
{
  "from": "jump-host",
  "to": "engineering-workstation",
  "exploit": "credential_reuse",
  "likelihood": 0.8
}
```

## 3. Recommendation

Represents a single mitigation action output by the prioritization engine, ranked by how much it reduces attacker reachability to target nodes relative to its cost.

| Field | Type | Description |
|---|---|---|
| `action` | string | Human-readable description of the mitigation (e.g. `"Patch CVE-2021-26855 on mail-server"`, `"Rotate shared credential between jump-host and engineering-workstation"`). |
| `cost` | int | Relative implementation cost/effort, on whatever ordinal scale the engine uses (e.g. 1-10). |
| `paths_cut` | int | Number of distinct attack paths to target nodes eliminated by taking this action. |
| `residual_shortest_path` | int | Length (in hops/edges) of the shortest remaining attack path to a target node after this action is applied. |
| `approx_bound` | string | A human-readable note on the approximation guarantee or confidence of this recommendation (e.g. `"within 2x optimal (greedy set cover)"`). |

### Example

```json
{
  "action": "Rotate shared credential between jump-host and engineering-workstation",
  "cost": 2,
  "paths_cut": 3,
  "residual_shortest_path": 4,
  "approx_bound": "within 2x optimal (greedy set cover)"
}
```
