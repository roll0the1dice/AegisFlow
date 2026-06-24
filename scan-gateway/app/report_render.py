"""HTML report rendering helpers."""

from __future__ import annotations

from typing import Any

SEVERITY_LABELS: dict[str, str] = {
    "critical": "严重",
    "high": "高危",
    "medium": "中危",
    "low": "低危",
    "info": "信息",
}

SEVERITY_ROWS: list[tuple[str, str]] = [
    ("critical", "严重"),
    ("high", "高危"),
    ("medium", "中危"),
    ("low", "低危"),
    ("info", "信息"),
]

SEVERITY_RANK = {"info": 0, "low": 1, "medium": 2, "high": 3, "critical": 4}


def sort_findings(findings: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Nuclei entries first, then by severity descending."""

    def sort_key(item: dict[str, Any]) -> tuple[int, int, str]:
        source_rank = 0 if item.get("source") == "nuclei" else 1
        severity = str(item.get("severity") or "info")
        return (source_rank, -SEVERITY_RANK.get(severity, 0), str(item.get("title") or ""))

    return sorted(findings, key=sort_key)


def build_report_context(report: dict[str, Any]) -> dict[str, Any]:
    return {
        "report": report,
        "severity_labels": SEVERITY_LABELS,
        "severity_rows": SEVERITY_ROWS,
        "sorted_findings": sort_findings(report.get("findings") or []),
    }
