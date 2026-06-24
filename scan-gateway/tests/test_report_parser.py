"""Unit tests for report_parser and report_store."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from app.report_parser import find_run_dir_for_scan, parse_run_dir, read_run_summary
from app.report_store import ReportStore

FIXTURES = Path(__file__).parent / "fixtures"
SAMPLE_RUN = FIXTURES / "run_abc123def456_20260624_150817"
SCAN_ID = "abc123def456"


class ReportParserTests(unittest.TestCase):
    def test_find_run_dir_by_prefix(self) -> None:
        found = find_run_dir_for_scan(SCAN_ID, FIXTURES)
        self.assertIsNotNone(found)
        assert found is not None
        self.assertEqual(found.name, SAMPLE_RUN.name)

    def test_read_run_summary(self) -> None:
        summary = read_run_summary(SAMPLE_RUN)
        self.assertEqual(summary["scan_id"], SCAN_ID)
        self.assertEqual(summary["targets"], ["192.168.3.2"])
        self.assertEqual(summary["started_at"], "2026-06-24T15:08:17Z")

    def test_parse_run_dir_structure(self) -> None:
        report = parse_run_dir(
            SAMPLE_RUN,
            scan_id=SCAN_ID,
            product_name="Test-Product",
            started_at="2026-06-24T15:08:17Z",
            finished_at="2026-06-24T15:09:40Z",
        )

        self.assertEqual(report["meta"]["scan_id"], SCAN_ID)
        self.assertEqual(report["meta"]["product_name"], "Test-Product")
        self.assertEqual(report["summary"]["hosts_total"], 1)
        self.assertEqual(report["summary"]["ports_open"], 2)
        self.assertEqual(report["summary"]["vulnerabilities"]["critical"], 1)
        self.assertEqual(report["summary"]["vulnerabilities"]["medium"], 1)
        self.assertEqual(report["summary"]["vulnerabilities"]["info"], 2)

        nmap_findings = [f for f in report["findings"] if f["source"] == "nmap"]
        self.assertEqual(len(nmap_findings), 2)
        self.assertIn("8080", nmap_findings[1]["title"])

        nuclei_findings = [f for f in report["findings"] if f["source"] == "nuclei"]
        self.assertEqual(len(nuclei_findings), 2)
        self.assertEqual(nuclei_findings[1]["cve"], ["CVE-2024-1234"])
        self.assertEqual(report["hosts"][0]["max_severity"], "critical")
        self.assertEqual(report["hosts"][0]["vuln_count"], 4)


class ReportStoreTests(unittest.TestCase):
    def test_cache_roundtrip(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            reports_root = Path(tmp) / "reports"
            cache_root = Path(tmp) / "cache"
            reports_root.mkdir()
            cache_root.mkdir()

            import shutil

            shutil.copytree(SAMPLE_RUN, reports_root / SAMPLE_RUN.name)

            store = ReportStore(reports_root, cache_root)
            record = {
                "id": SCAN_ID,
                "product_name": "Cached-Product",
                "targets": ["192.168.3.2"],
                "created_at": "2026-06-24T15:08:17Z",
                "finished_at": "2026-06-24T15:09:40Z",
            }
            report = store.get_report(SCAN_ID, record)
            self.assertIsNotNone(report)
            assert report is not None
            self.assertEqual(report["meta"]["product_name"], "Cached-Product")

            cache_file = cache_root / f"{SCAN_ID}.json"
            self.assertTrue(cache_file.is_file())

            cached = store.get_report(SCAN_ID, record)
            self.assertEqual(cached, report)

    def test_list_run_dirs(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            reports_root = Path(tmp) / "reports"
            reports_root.mkdir()
            import shutil

            shutil.copytree(SAMPLE_RUN, reports_root / SAMPLE_RUN.name)
            store = ReportStore(reports_root, Path(tmp) / "cache")
            runs = store.list_run_dirs()
            self.assertEqual(len(runs), 1)
            self.assertEqual(runs[0]["scan_id"], SCAN_ID)


if __name__ == "__main__":
    unittest.main()
