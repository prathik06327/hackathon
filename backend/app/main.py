import json

from pydantic import ValidationError
from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware

from app.analysis import prepare, require_candidates, require_reachable_target
from app.errors import install_error_handlers
from app.models import (
    AnalysisResponse,
    RecommendationResponse,
    Scale,
    TopologyRequest,
    TopologyResponse,
    WhatIfRequest,
    WhatIfResponse,
)
from app.report import build_work_order_pdf
from eval.compare_cvss import compare, format_report
from graph.graph_builder import graph_to_edge_list
from graph.path_analysis import find_attack_paths, summarize
from graph.prioritize import build_work_order
from graph.actions import generate_candidate_actions
from graph.whatif import UnknownActionError, evaluate_whatif
from parsers.nmap_parser import NmapParseError, parse_nmap_xml
from synthetic_topology import DEFAULT_SEED, generate_synthetic_topology

app = FastAPI(title="Attack Path Prioritization API")

install_error_handlers(app)

# Uploads are parsed into memory, so cap them well below anything that could
# exhaust the process.
MAX_UPLOAD_BYTES = 8 * 1024 * 1024

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


def _bad_request(message: str, kind: str) -> HTTPException:
    return HTTPException(status_code=400, detail={"message": message, "type": kind})


def _topology_from_bytes(raw: bytes, filename: str | None) -> dict:
    """Turn an uploaded file into a topology document.

    Dispatches on content rather than file extension — judges rename files,
    and a mislabelled upload should still work if its contents are valid.
    """
    if not raw.strip():
        raise _bad_request("The uploaded file is empty.", "empty_upload")

    head = raw.lstrip()[:1]

    if head in (b"<",):
        try:
            return parse_nmap_xml(raw)
        except NmapParseError as err:
            raise _bad_request(str(err), "invalid_nmap_xml") from err

    if head in (b"{", b"["):
        try:
            payload = json.loads(raw)
        except (json.JSONDecodeError, UnicodeDecodeError) as err:
            raise _bad_request(f"Not valid JSON: {err}", "invalid_json") from err

        if isinstance(payload, list):
            payload = {"nodes": payload}
        if not isinstance(payload, dict):
            raise _bad_request(
                "A topology must be a JSON object with a 'nodes' list.", "invalid_topology"
            )
        return _canonical_topology(payload, scale="upload")

    name = f" ({filename})" if filename else ""
    raise _bad_request(
        f"Unrecognised file{name}: expected Nmap XML or a topology JSON document.",
        "unsupported_file",
    )


def _canonical_topology(payload: dict, scale: str) -> dict:
    """Validate a raw dict against the topology schema and normalise it."""
    try:
        parsed = TopologyRequest.model_validate(payload)
    except ValidationError as err:
        first = err.errors()[0]
        field = ".".join(str(p) for p in first.get("loc", []) if p != "body")
        raise _bad_request(
            f"Invalid topology: {field or 'body'} — {first.get('msg', 'invalid value')}.",
            "invalid_topology",
        ) from err

    document = parsed.model_dump()
    return {
        "scale": payload.get("scale", scale),
        "seed": payload.get("seed", 0),
        "nodes": document["nodes"],
        "firewall_rules": document["firewall_rules"],
    }


@app.post("/topology", response_model=TopologyResponse)
async def submit_topology(request: Request):
    """Accept a topology as JSON, or as an uploaded Nmap XML / topology file.

    One route handles both because the frontend offers a single "load a
    topology" affordance; the request's content type decides which path it
    takes.
    """
    content_type = (request.headers.get("content-type") or "").split(";")[0].strip()

    if content_type in ("multipart/form-data", "application/x-www-form-urlencoded"):
        form = await request.form()
        upload = form.get("file")
        if upload is None or not hasattr(upload, "read"):
            raise _bad_request(
                "No file was uploaded. Send the file in a form field named 'file'.",
                "missing_file",
            )

        raw = await upload.read()
        if len(raw) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail={
                    "message": (
                        f"File is {len(raw) // 1024} KB, above the "
                        f"{MAX_UPLOAD_BYTES // 1024} KB upload limit."
                    ),
                    "type": "upload_too_large",
                },
            )
        return _topology_from_bytes(raw, getattr(upload, "filename", None))

    raw = await request.body()
    if not raw.strip():
        raise _bad_request(
            "Request body is empty. Send a topology JSON document or upload a file.",
            "empty_body",
        )
    return _topology_from_bytes(raw, None)


@app.get("/topology/synthetic", response_model=TopologyResponse)
def synthetic_topology(
    scale: Scale = Query("medium", description="small (~10 hosts), medium (~25), large (~50)"),
    seed: int = Query(DEFAULT_SEED, description="Fixed seed keeps demo runs reproducible"),
):
    """Generate a seeded Purdue-model ICS topology at the requested scale."""
    return generate_synthetic_topology(scale, seed)


@app.post("/analyze", response_model=AnalysisResponse)
def analyze(topology: TopologyRequest):
    """Build the attack graph, then enumerate and score attacker paths."""
    document = topology.model_dump()
    graph, entry_points, targets, limits = prepare(document)

    paths = find_attack_paths(
        graph,
        entry_points,
        targets,
        max_depth=limits["max_depth"],
        max_paths=limits["max_paths"],
    )
    summary = summarize(graph, entry_points, targets, paths)
    summary["truncated"] = len(paths) >= limits["max_paths"]
    summary["sampled"] = limits["sampled"]

    return {
        "edges": graph_to_edge_list(graph),
        "paths": paths,
        "summary": summary,
    }


@app.post("/recommend", response_model=RecommendationResponse)
def recommend(
    topology: TopologyRequest,
    budget: int = Query(12, ge=1, le=200, description="Total cost the work order may spend"),
):
    """Greedy work order: the best affordable hardening actions, in order."""
    document = topology.model_dump()
    graph, entry_points, targets, limits = prepare(document)
    require_reachable_target(graph, entry_points, targets)
    require_candidates(generate_candidate_actions(graph, document))

    return build_work_order(
        graph,
        document,
        entry_points,
        targets,
        budget,
        max_depth=limits["max_depth"],
        max_paths=limits["max_paths"],
    )


@app.post("/whatif", response_model=WhatIfResponse)
def whatif(
    request: WhatIfRequest,
    budget: int = Query(12, ge=1, le=200, description="Budget used to pick the comparison"),
):
    """Score a user-proposed action against the tool's own top pick."""
    document = request.model_dump()
    action_spec = document.pop("action")
    graph, entry_points, targets, limits = prepare(document)
    require_reachable_target(graph, entry_points, targets)
    require_candidates(generate_candidate_actions(graph, document))

    try:
        return evaluate_whatif(
            graph,
            document,
            action_spec,
            entry_points,
            targets,
            budget,
            max_depth=limits["max_depth"],
            max_paths=limits["max_paths"],
        )
    except UnknownActionError as err:
        raise HTTPException(
            status_code=422,
            detail={"message": str(err), "type": "unknown_action"},
        ) from err


@app.get("/compare-cvss")
def compare_cvss_endpoint(
    scale: Scale = Query("medium"),
    seed: int = Query(DEFAULT_SEED),
    budget: int = Query(12, ge=1, le=200),
    top_n: int = Query(3, ge=1, le=10),
):
    """Severity-ranked remediation versus graph-ranked, on the same topology."""
    topology = generate_synthetic_topology(scale, seed)
    graph, entry_points, targets, limits = prepare(topology)

    report = compare(
        topology,
        graph,
        entry_points,
        targets,
        budget=budget,
        top_n=top_n,
        max_depth=limits["max_depth"],
        max_paths=limits["max_paths"],
    )
    return {**report, "text": format_report(report)}


def _work_order_pdf_response(topology: dict, budget: int) -> Response:
    """Shared body for both export routes."""
    graph, entry_points, targets, limits = prepare(topology)
    require_reachable_target(graph, entry_points, targets)

    paths = find_attack_paths(
        graph,
        entry_points,
        targets,
        max_depth=limits["max_depth"],
        max_paths=limits["max_paths"],
    )
    summary = summarize(graph, entry_points, targets, paths)
    summary["truncated"] = len(paths) >= limits["max_paths"]

    work_order = build_work_order(
        graph,
        topology,
        entry_points,
        targets,
        budget,
        max_depth=limits["max_depth"],
        max_paths=limits["max_paths"],
    )

    pdf = build_work_order_pdf(topology, work_order, summary)
    label = str(topology.get("scale", "topology")).replace(" ", "-")
    filename = f"work-order-{label}-budget{budget}.pdf"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.post("/export")
def export_uploaded_work_order(
    topology: TopologyRequest,
    budget: int = Query(12, ge=1, le=200),
):
    """Work-order PDF for a topology supplied in the request body.

    The GET form can only reproduce seeded synthetic topologies; an imported
    scan has no seed to regenerate from, so it has to send its own document.
    """
    document = topology.model_dump()
    document.setdefault("scale", "imported")
    return _work_order_pdf_response(document, budget)


@app.get("/export")
def export_work_order(
    scale: Scale = Query("medium"),
    seed: int = Query(DEFAULT_SEED),
    budget: int = Query(12, ge=1, le=200),
):
    """Download the work order for a topology as a one-page PDF.

    Takes the topology's parameters rather than a stored "last result":
    generation is seeded, so the same query reproduces the same topology and
    the same work order. That keeps the endpoint stateless, which matters as
    soon as there is more than one worker process serving requests.
    """
    return _work_order_pdf_response(generate_synthetic_topology(scale, seed), budget)
