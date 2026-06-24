"""Cache and retrieve parsed scan reports."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from app.report_parser import find_run_dir_for_scan, parse_run_dir, read_run_summary


class ReportStore:
    def __init__(
        self,
        reports_dir: str | Path,
        cache_dir: str | Path | None = None,
    ) -> None:
        self.reports_dir = Path(reports_dir)
        self.cache_dir = Path(cache_dir or os.environ.get("REPORT_CACHE_DIR", "/data/report_cache"))
        self.cache_dir.mkdir(parents=True, exist_ok=True)

    def _cache_path(self, scan_id: str) -> Path:
        return self.cache_dir / f"{scan_id}.json"

    def _run_dir_mtime(self, run_dir: Path) -> float:
        latest = run_dir.stat().st_mtime
        for pattern in ("nmap_result.xml", "nuclei_result.jsonl", "SUMMARY.txt"):
            candidate = run_dir / pattern
            if candidate.is_file():
                latest = max(latest, candidate.stat().st_mtime)
        return latest

    def _load_cache(self, scan_id: str, run_dir: Path) -> dict[str, Any] | None:
        cache_path = self._cache_path(scan_id)
        if not cache_path.is_file():
            return None
        try:
            if cache_path.stat().st_mtime < self._run_dir_mtime(run_dir):
                return None
            with open(cache_path, encoding="utf-8") as fh:
                data = json.load(fh)
            if isinstance(data, dict):
                return data
        except (OSError, ValueError, json.JSONDecodeError):
            return None
        return None

    def _save_cache(self, scan_id: str, report: dict[str, Any]) -> None:
        cache_path = self._cache_path(scan_id)
        try:
            with open(cache_path, "w", encoding="utf-8") as fh:
                json.dump(report, fh, ensure_ascii=False, indent=2)
        except OSError:
            pass

    def get_report(self, scan_id: str, scan_record: dict[str, Any] | None = None) -> dict[str, Any] | None:
        run_dir = find_run_dir_for_scan(scan_id, self.reports_dir)
        if run_dir is None:
            return None

        cached = self._load_cache(scan_id, run_dir)
        if cached is not None:
            return cached

        record = scan_record or {}
        report = parse_run_dir(
            run_dir,
            scan_id=scan_id,
            product_name=record.get("product_name"),
            targets=record.get("targets"),
            started_at=record.get("created_at"),
            finished_at=record.get("finished_at"),
        )
        self._save_cache(scan_id, report)
        return report

    def list_run_dirs(self) -> list[dict[str, Any]]:
        if not self.reports_dir.is_dir():
            return []

        entries: list[dict[str, Any]] = []
        for entry in self.reports_dir.iterdir():
            if not entry.is_dir() or not entry.name.startswith("run_"):
                continue
            summary = {}
            summary_path = entry / "SUMMARY.txt"
            if summary_path.is_file():
                summary = read_run_summary(entry)
            entries.append(
                {
                    "run_dir": entry.name,
                    "scan_id": summary.get("scan_id"),
                    "targets": summary.get("targets", []),
                    "mtime": entry.stat().st_mtime,
                }
            )
        entries.sort(key=lambda item: item.get("mtime", 0), reverse=True)
        return entries
