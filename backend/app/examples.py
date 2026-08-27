SYNTHETIC_TOPOLOGY = {
    "nodes": [
        {
            "id": "mail-server",
            "zone": "it",
            "services": [
                {"name": "Exchange OWA", "port": 443, "cve": "CVE-2021-26855"}
            ],
            "credentials_shared_with": [],
            "is_target": False,
        },
        {
            "id": "jump-host",
            "zone": "it",
            "services": [
                {"name": "RDP", "port": 3389, "cve": "CVE-2019-0708"}
            ],
            "credentials_shared_with": ["engineering-workstation"],
            "is_target": False,
        },
        {
            "id": "hmi",
            "zone": "supervisory",
            "services": [
                {"name": "Web HMI", "port": 80, "cve": "CVE-2021-22681"},
                {"name": "VNC", "port": 5900, "cve": "CVE-2019-15597"},
            ],
            "credentials_shared_with": [],
            "is_target": False,
        },
        {
            "id": "engineering-workstation",
            "zone": "supervisory",
            "services": [{"name": "RDP", "port": 3389, "cve": None}],
            "credentials_shared_with": ["jump-host"],
            "is_target": False,
        },
        {
            "id": "plc",
            "zone": "control",
            "services": [
                {"name": "Modbus TCP", "port": 502, "cve": "CVE-2022-1161"}
            ],
            "credentials_shared_with": [],
            "is_target": False,
        },
        {
            "id": "actuator",
            "zone": "field",
            "services": [
                {"name": "4-20mA control loop", "port": None, "cve": None}
            ],
            "credentials_shared_with": [],
            "is_target": True,
        },
    ]
}

DERIVED_EDGES = [
    {
        "from": "mail-server",
        "to": "jump-host",
        "exploit": "CVE-2021-26855",
        "likelihood": 0.7,
    },
    {
        "from": "jump-host",
        "to": "engineering-workstation",
        "exploit": "credential_reuse",
        "likelihood": 0.8,
    },
    {
        "from": "engineering-workstation",
        "to": "hmi",
        "exploit": "network_flow",
        "likelihood": 0.6,
    },
    {
        "from": "hmi",
        "to": "plc",
        "exploit": "CVE-2022-1161",
        "likelihood": 0.5,
    },
    {
        "from": "plc",
        "to": "actuator",
        "exploit": "network_flow",
        "likelihood": 0.9,
    },
]

RECOMMENDATIONS = [
    {
        "action": "Rotate shared credential between jump-host and engineering-workstation",
        "cost": 2,
        "paths_cut": 3,
        "residual_shortest_path": 4,
        "approx_bound": "within 2x optimal (greedy set cover)",
    },
    {
        "action": "Patch CVE-2021-26855 on mail-server",
        "cost": 4,
        "paths_cut": 1,
        "residual_shortest_path": 3,
        "approx_bound": "within 2x optimal (greedy set cover)",
    },
    {
        "action": "Segment plc from hmi network zone",
        "cost": 6,
        "paths_cut": 1,
        "residual_shortest_path": 5,
        "approx_bound": "within 2x optimal (greedy set cover)",
    },
]

WHATIF_RESULT = {
    "action": "Rotate shared credential between jump-host and engineering-workstation",
    "cost": 2,
    "paths_cut": 3,
    "residual_shortest_path": 4,
    "approx_bound": "within 2x optimal (greedy set cover), evaluated on submitted topology",
}
