"""One-page PDF work order built from a recommendation list."""

from __future__ import annotations

import io
from datetime import date

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ACCENT = colors.HexColor("#1f2937")
MUTED = colors.HexColor("#6b7280")
RULE = colors.HexColor("#d1d5db")

# Base-14 Helvetica maps HTML entities like &bull; and &middot; to garbage
# codepoints in the output, so every string rendered into the PDF stays ASCII.
KIND_LABEL = {
    "patch": "Patch",
    "rotate_credential": "Credential",
    "firewall": "Segmentation",
}


def _styles():
    base = getSampleStyleSheet()
    return {
        "title": ParagraphStyle(
            "title", parent=base["Title"], fontSize=17, spaceAfter=2, textColor=ACCENT
        ),
        "subtitle": ParagraphStyle(
            "subtitle", parent=base["Normal"], fontSize=9, textColor=MUTED
        ),
        "headline": ParagraphStyle(
            "headline", parent=base["Normal"], fontSize=11, spaceBefore=8, spaceAfter=8
        ),
        "cell": ParagraphStyle("cell", parent=base["Normal"], fontSize=8.5, leading=11),
        "foot": ParagraphStyle("foot", parent=base["Normal"], fontSize=7.5, textColor=MUTED),
    }


def build_work_order_pdf(topology: dict, work_order: dict, summary: dict) -> bytes:
    """Render a work order to PDF bytes.

    Deliberately one page: this is the artefact somebody carries into a
    change-control meeting, not a full report.
    """
    styles = _styles()
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=14 * mm,
        title="Attack Path Remediation Work Order",
    )

    recommendations = work_order.get("recommendations", [])
    eliminated = work_order.get("paths_eliminated", 0)
    original = work_order.get("original_path_count", 0)
    pct = round(eliminated / original * 100, 1) if original else 0.0

    story = [
        Paragraph("Attack Path Remediation Work Order", styles["title"]),
        Paragraph(
            f"{topology.get('scale', 'custom')} topology | "
            f"{len(topology.get('nodes', []))} hosts | "
            f"generated {date.today().isoformat()}",
            styles["subtitle"],
        ),
        Spacer(1, 7 * mm),
        Paragraph(
            f"<b>{eliminated} of {original} attacker paths eliminated ({pct}%)</b> "
            f"across {len(recommendations)} actions, spending "
            f"{work_order.get('budget_spent', 0)} of {work_order.get('budget', 0)} budget. "
            f"{summary.get('reachable_targets', 0)} of "
            f"{summary.get('total_targets', 0)} targets were reachable before remediation.",
            styles["headline"],
        ),
    ]

    header = ["#", "Action", "Type", "Cost", "Paths cut", "Residual"]
    rows = [header]
    for i, rec in enumerate(recommendations, start=1):
        residual = rec.get("residual_shortest_path")
        rows.append(
            [
                str(i),
                Paragraph(rec["action"], styles["cell"]),
                KIND_LABEL.get(rec.get("kind"), rec.get("kind", "-")),
                str(rec["cost"]),
                f"{rec['paths_cut']:,}",
                "none" if residual is None else f"{residual} hops",
            ]
        )

    if not recommendations:
        rows.append(["-", Paragraph("No action fits the budget.", styles["cell"]), "-", "-", "-", "-"])

    table = Table(
        rows,
        colWidths=[8 * mm, 78 * mm, 22 * mm, 14 * mm, 21 * mm, 21 * mm],
        repeatRows=1,
    )
    table.setStyle(
        TableStyle(
            [
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("TEXTCOLOR", (0, 0), (-1, 0), ACCENT),
                ("LINEBELOW", (0, 0), (-1, 0), 0.8, ACCENT),
                ("LINEBELOW", (0, 1), (-1, -2), 0.3, RULE),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ALIGN", (3, 0), (-1, -1), "RIGHT"),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(table)
    story.append(Spacer(1, 6 * mm))

    if recommendations:
        story.append(
            Paragraph(
                f"Selection method: {recommendations[0].get('approx_bound', 'greedy')}.",
                styles["foot"],
            )
        )

    notes = [
        "Residual is the shortest attacker path to any target remaining after the "
        "action is applied; \"none\" means no path survives.",
        "Patching lowers the likelihood of a path without removing network "
        "reachability, so a patch may show zero paths cut while still reducing risk.",
    ]
    if summary.get("truncated"):
        notes.append(
            "Path enumeration hit its cap, so path counts are a lower bound."
        )

    for note in notes:
        story.append(Paragraph(f"- {note}", styles["foot"]))

    doc.build(story)
    return buffer.getvalue()
