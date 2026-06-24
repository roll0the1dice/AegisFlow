"""Tests for report HTML rendering."""

from __future__ import annotations

import unittest
from pathlib import Path

try:
    from jinja2 import Environment, FileSystemLoader

    HAS_JINJA2 = True
except ImportError:  # pragma: no cover - optional in bare dev env
    HAS_JINJA2 = False

from app.report_parser import parse_run_dir
from app.report_render import build_report_context, sort_findings

FIXTURES = Path(__file__).parent / "fixtures"
SAMPLE_RUN = FIXTURES / "run_abc123def456_20260624_150817"
SCAN_ID = "abc123def456"
TEMPLATES_DIR = Path(__file__).resolve().parent.parent / "app" / "templates"


class ReportRenderTests(unittest.TestCase):
    def test_sort_findings_nuclei_first(self) -> None:
        findings = [
            {"source": "nmap", "severity": "info", "title": "port"},
            {"source": "nuclei", "severity": "medium", "title": "b"},
            {"source": "nuclei", "severity": "critical", "title": "a"},
        ]
        sorted_items = sort_findings(findings)
        self.assertEqual(sorted_items[0]["severity"], "critical")
        self.assertEqual(sorted_items[-1]["source"], "nmap")

    @unittest.skipIf(not HAS_JINJA2, "jinja2 not installed")
    def test_report_html_renders(self) -> None:
        from jinja2 import Environment, FileSystemLoader
        report = parse_run_dir(SAMPLE_RUN, scan_id=SCAN_ID)
        context = build_report_context(report)
        env = Environment(loader=FileSystemLoader(str(TEMPLATES_DIR)), autoescape=True)
        html = env.get_template("report.html").render(**context)
        self.assertIn("AegisFlow 安全评估报告", html)
        self.assertIn("192.168.3.2", html)
        self.assertIn("CVE-2024-1234", html)
        self.assertIn("主机风险汇总", html)
        self.assertIn("端口与服务", html)


if __name__ == "__main__":
    unittest.main()
