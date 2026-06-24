"""Parse scanner run directories into unified report JSON."""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from xml.etree import ElementTree as ET

SEVERITY_ORDER = ("info", "low", "medium", "high", "critical")

SUMMARY_SCAN_ID_RE = re.compile(r"^扫描任务\s*ID\s*:\s*(.+)$", re.MULTILINE)
SUMMARY_TARGETS_RE = re.compile(r"^扫描目标\s*:\s*(.+)$", re.MULTILINE)
SUMMARY_STARTED_RE = re.compile(r"^开始时间\s*:\s*(.+)$", re.MULTILINE)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _normalize_severity(raw: str | None) -> str:
    value = (raw or "info").strip().lower()
    if value in SEVERITY_ORDER:
        return value
    return "info"


def _severity_rank(severity: str) -> int:
    try:
        return SEVERITY_ORDER.index(severity)
    except ValueError:
        return 0


def _max_severity(severities: list[str]) -> str:
    if not severities:
        return "info"
    return max(severities, key=_severity_rank)


def _parse_summary_text(text: str) -> dict[str, Any]:
    meta: dict[str, Any] = {}
    scan_id_match = SUMMARY_SCAN_ID_RE.search(text)
    if scan_id_match:
        scan_id = scan_id_match.group(1).strip()
        if scan_id and scan_id != "<未关联>":
            meta["scan_id"] = scan_id

    targets_match = SUMMARY_TARGETS_RE.search(text)
    if targets_match:
        meta["targets"] = targets_match.group(1).split()

    started_match = SUMMARY_STARTED_RE.search(text)
    if started_match:
        raw = started_match.group(1).strip()
        try:
            dt = datetime.strptime(raw, "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
            meta["started_at"] = dt.isoformat().replace("+00:00", "Z")
        except ValueError:
            meta["started_at"] = raw
    return meta


def _read_summary(run_dir: Path) -> dict[str, Any]:
    summary_path = run_dir / "SUMMARY.txt"
    if not summary_path.is_file():
        return {}
    try:
        return _parse_summary_text(summary_path.read_text(encoding="utf-8", errors="replace"))
    except OSError:
        return {}


def _nmap_xml_path(run_dir: Path) -> Path | None:
    merged = run_dir / "nmap_result.xml"
    if merged.is_file() and merged.stat().st_size > 0:
        return merged
    per_target = sorted(run_dir.glob("nmap_result_*.xml"))
    if per_target:
        return per_target[0]
    return None


def _parse_nmap_xml(path: Path) -> tuple[dict[str, str], list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    """Return tools, hosts, ports, nmap findings."""
    tools: dict[str, str] = {}
    hosts: list[dict[str, Any]] = []
    ports: list[dict[str, Any]] = []
    findings: list[dict[str, Any]] = []

    try:
        root = ET.parse(path).getroot()
    except (ET.ParseError, OSError):
        return tools, hosts, ports, findings

    if root.tag == "nmaprun":
        version = root.get("version") or ""
        if version:
            tools["nmap"] = version

    for host_el in root.iter("host"):
        address = ""
        hostname = ""
        for addr_el in host_el.findall("address"):
            if addr_el.get("addrtype") in ("ipv4", "ipv6"):
                address = addr_el.get("addr", "")
                break
        if not address:
            continue

        state = "unknown"
        status_el = host_el.find("status")
        if status_el is not None:
            state = status_el.get("state", "unknown")

        hostnames_el = host_el.find("hostnames")
        if hostnames_el is not None:
            for hn in hostnames_el.findall("hostname"):
                name = hn.get("name", "")
                if name:
                    hostname = name
                    break

        host_ports: list[dict[str, Any]] = []
        ports_el = host_el.find("ports")
        if ports_el is not None:
            for port_el in ports_el.findall("port"):
                state_el = port_el.find("state")
                if state_el is None or state_el.get("state") != "open":
                    continue

                protocol = port_el.get("protocol", "tcp")
                try:
                    port_num = int(port_el.get("portid", "0"))
                except ValueError:
                    continue

                service_name = ""
                product = ""
                version = ""
                cpe = ""
                service_el = port_el.find("service")
                if service_el is not None:
                    service_name = service_el.get("name", "")
                    product = service_el.get("product", "") or ""
                    version = service_el.get("version", "") or ""
                    cpe = service_el.get("cpe", "") or ""

                port_record = {
                    "host": address,
                    "port": port_num,
                    "protocol": protocol,
                    "state": "open",
                    "service": service_name,
                    "product": product,
                    "version": version,
                    "cpe": cpe,
                }
                host_ports.append(port_record)
                ports.append(port_record)

                svc_label = service_name or "unknown"
                prod_label = product or "unknown"
                findings.append(
                    {
                        "host": address,
                        "port": port_num,
                        "severity": "info",
                        "title": f"开放端口 {port_num}/{protocol} ({svc_label}/{prod_label})",
                        "source": "nmap",
                        "cve": [],
                        "description": "",
                        "remediation": "",
                    }
                )

        hosts.append(
            {
                "address": address,
                "hostname": hostname,
                "state": state,
                "ports_open": len(host_ports),
                "max_severity": "info" if host_ports else "info",
            }
        )

    return tools, hosts, ports, findings


def _extract_cves(info: dict[str, Any]) -> list[str]:
    cves: list[str] = []
    classification = info.get("classification") or {}
    if isinstance(classification, dict):
        cve_id = classification.get("cve-id")
        if isinstance(cve_id, list):
            cves.extend(str(c) for c in cve_id if c)
        elif cve_id:
            cves.append(str(cve_id))

    for tag in info.get("tags") or []:
        if isinstance(tag, str) and tag.lower().startswith("cve-"):
            cves.append(tag.upper())

    for ref in info.get("reference") or []:
        if not isinstance(ref, str):
            continue
        match = re.search(r"CVE-\d{4}-\d+", ref, re.IGNORECASE)
        if match:
            cves.append(match.group(0).upper())

    seen: set[str] = set()
    unique: list[str] = []
    for cve in cves:
        normalized = cve.upper()
        if normalized not in seen:
            seen.add(normalized)
            unique.append(normalized)
    return unique


def _parse_nuclei_jsonl(path: Path) -> list[dict[str, Any]]:
    findings: list[dict[str, Any]] = []
    if not path.is_file():
        return findings

    try:
        lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return findings

    for line in lines:
        line = line.strip()
        if not line:
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError:
            continue
        if not isinstance(row, dict):
            continue

        info = row.get("info") or {}
        if not isinstance(info, dict):
            info = {}

        severity = _normalize_severity(info.get("severity"))
        host = str(row.get("ip") or row.get("host") or "")
        port_raw = row.get("port")
        port: int | None = None
        if port_raw is not None and str(port_raw).isdigit():
            port = int(port_raw)

        title = str(info.get("name") or row.get("template-id") or "Nuclei 发现")
        description = str(info.get("description") or "")
        references = info.get("reference") or []
        remediation = ""
        if isinstance(references, list) and references:
            remediation = "\n".join(str(r) for r in references if r)

        finding: dict[str, Any] = {
            "host": host,
            "severity": severity,
            "title": title,
            "source": "nuclei",
            "cve": _extract_cves(info),
            "description": description,
            "remediation": remediation,
        }
        if port is not None:
            finding["port"] = port
        url = row.get("url") or row.get("matched-at")
        if url:
            finding["url"] = str(url)
        matcher = row.get("matcher-name")
        if matcher:
            finding["matcher"] = str(matcher)

        findings.append(finding)

    return findings


def _nuclei_jsonl_path(run_dir: Path) -> Path | None:
    merged = run_dir / "nuclei_result.jsonl"
    if merged.is_file():
        return merged
    per_target = sorted(run_dir.glob("nuclei_result_*.jsonl"))
    return per_target[0] if per_target else None


def _aggregate_summary(
    hosts: list[dict[str, Any]], ports: list[dict[str, Any]], findings: list[dict[str, Any]]
) -> dict[str, Any]:
    vuln_counts = {s: 0 for s in SEVERITY_ORDER}
    for finding in findings:
        sev = _normalize_severity(finding.get("severity"))
        vuln_counts[sev] = vuln_counts.get(sev, 0) + 1

    hosts_up = sum(1 for h in hosts if h.get("state") == "up")
    total_vulns = sum(vuln_counts.values())

    return {
        "hosts_up": hosts_up,
        "hosts_total": len(hosts),
        "ports_open": len(ports),
        "vulnerabilities": {
            **vuln_counts,
            "total": total_vulns,
        },
    }


def _apply_host_severity(hosts: list[dict[str, Any]], findings: list[dict[str, Any]]) -> None:
    by_host: dict[str, list[str]] = {}
    for finding in findings:
        host = finding.get("host")
        if not host:
            continue
        by_host.setdefault(str(host), []).append(_normalize_severity(finding.get("severity")))

    for host in hosts:
        address = host.get("address", "")
        severities = by_host.get(address, [])
        host["max_severity"] = _max_severity(severities) if severities else "info"
        host["vuln_count"] = len(severities)


def read_run_summary(run_dir: Path | str) -> dict[str, Any]:
    """Read SUMMARY.txt metadata from a run directory."""
    return _read_summary(Path(run_dir))


def find_run_dir_for_scan(scan_id: str, reports_root: Path | str) -> Path | None:
    """Locate the run directory for a scan task id."""
    root = Path(reports_root)
    if not root.is_dir():
        return None

    prefix = f"run_{scan_id}_"
    candidates: list[Path] = []
    for entry in root.iterdir():
        if not entry.is_dir():
            continue
        if entry.name.startswith(prefix):
            candidates.append(entry)

    if candidates:
        return max(candidates, key=lambda p: p.stat().st_mtime)

    scan_id_label = f"扫描任务 ID  : {scan_id}"
    for entry in sorted(root.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True):
        if not entry.is_dir() or not entry.name.startswith("run_"):
            continue
        summary_path = entry / "SUMMARY.txt"
        if not summary_path.is_file():
            continue
        try:
            text = summary_path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        if scan_id_label in text or f"扫描任务 ID  : {scan_id}" in text:
            return entry
        parsed = _parse_summary_text(text)
        if parsed.get("scan_id") == scan_id:
            return entry

    return None


def parse_run_dir(
    run_dir: Path | str,
    *,
    scan_id: str | None = None,
    product_name: str | None = None,
    targets: list[str] | None = None,
    started_at: str | None = None,
    finished_at: str | None = None,
) -> dict[str, Any]:
    """Parse a single run_* directory into unified report JSON."""
    path = Path(run_dir)
    if not path.is_dir():
        raise FileNotFoundError(f"运行目录不存在: {path}")

    summary_meta = _read_summary(path)
    run_name = path.name

    meta_scan_id = scan_id or summary_meta.get("scan_id") or ""
    meta_targets = targets or summary_meta.get("targets") or []
    meta_started = started_at or summary_meta.get("started_at")
    meta_finished = finished_at

    tools: dict[str, str] = {}
    hosts: list[dict[str, Any]] = []
    ports: list[dict[str, Any]] = []
    findings: list[dict[str, Any]] = []

    nmap_path = _nmap_xml_path(path)
    if nmap_path:
        nmap_tools, nmap_hosts, nmap_ports, nmap_findings = _parse_nmap_xml(nmap_path)
        tools.update(nmap_tools)
        hosts = nmap_hosts
        ports = nmap_ports
        findings.extend(nmap_findings)

    nuclei_path = _nuclei_jsonl_path(path)
    if nuclei_path:
        nuclei_findings = _parse_nuclei_jsonl(nuclei_path)
        findings.extend(nuclei_findings)

    _apply_host_severity(hosts, findings)
    summary = _aggregate_summary(hosts, ports, findings)

    return {
        "meta": {
            "scan_id": meta_scan_id,
            "run_dir": run_name,
            "product_name": product_name or "AegisFlow-Default-Product",
            "targets": meta_targets,
            "started_at": meta_started,
            "finished_at": meta_finished,
            "generated_at": _utc_now_iso(),
            "tools": tools,
        },
        "summary": summary,
        "hosts": hosts,
        "ports": ports,
        "findings": findings,
    }
