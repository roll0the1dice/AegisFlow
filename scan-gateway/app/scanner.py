"""Launch ephemeral scanner containers via the host Docker socket."""

from __future__ import annotations

import os
import re
import socket
import threading
import uuid
from datetime import datetime, timezone
from typing import Any

import docker
from docker.errors import DockerException, NotFound

LOGS_DIR = os.environ.get("SCAN_LOGS_DIR", "/data/logs")

TARGET_RE = re.compile(
    r"^("
    r"(\d{1,3}\.){3}\d{1,3}(/\d{1,2})?"
    r"|([a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}"
    r"|[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?"
    r")$"
)


def validate_targets(targets: list[str]) -> list[str]:
    cleaned: list[str] = []
    for raw in targets:
        t = raw.strip()
        if not t:
            continue
        if not TARGET_RE.match(t):
            raise ValueError(f"无效扫描目标: {t}")
        cleaned.append(t)
    if not cleaned:
        raise ValueError("请至少提供一个扫描目标")
    return cleaned


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _reports_host_path(client: docker.DockerClient) -> str:
    explicit = os.environ.get("REPORTS_HOST_PATH", "").strip()
    if explicit:
        return explicit

    container_id = os.environ.get("HOSTNAME", socket.gethostname())
    try:
        info = client.containers.get(container_id)
        for mount in info.attrs.get("Mounts", []):
            if mount.get("Destination") == "/reports":
                return mount["Source"]
    except (DockerException, KeyError, NotFound):
        pass

    return os.environ.get("REPORTS_BIND", "/reports")


class ScanStore:
    def __init__(self, path: str) -> None:
        self.path = path
        self._scans: dict[str, dict[str, Any]] = {}
        self._load()

    def _load(self) -> None:
        if not os.path.exists(self.path):
            return
        try:
            import json

            with open(self.path, encoding="utf-8") as fh:
                data = json.load(fh)
            if isinstance(data, dict):
                self._scans = data
        except (OSError, ValueError):
            self._scans = {}

    def _save(self) -> None:
        import json

        os.makedirs(os.path.dirname(self.path), exist_ok=True)
        with open(self.path, "w", encoding="utf-8") as fh:
            json.dump(self._scans, fh, ensure_ascii=False, indent=2)

    def list(self) -> list[dict[str, Any]]:
        return sorted(self._scans.values(), key=lambda s: s.get("created_at", ""), reverse=True)

    def get(self, scan_id: str) -> dict[str, Any] | None:
        return self._scans.get(scan_id)

    def create(
        self,
        scan_id: str,
        targets: list[str],
        container_id: str,
        container_name: str,
        product_name: str | None = None,
    ) -> dict[str, Any]:
        record = {
            "id": scan_id,
            "targets": targets,
            "product_name": product_name,
            "status": "running",
            "container_id": container_id,
            "container_name": container_name,
            "log_file": None,
            "created_at": _utc_now(),
            "finished_at": None,
            "error": None,
        }
        self._scans[scan_id] = record
        self._save()
        return record

    def update(self, scan_id: str, **fields: Any) -> dict[str, Any] | None:
        record = self._scans.get(scan_id)
        if not record:
            return None
        record.update(fields)
        self._save()
        return record


class ScanRunner:
    def __init__(self, store: ScanStore) -> None:
        self.store = store
        self.image = (
            f"{os.environ.get('AEGIS_IMAGE_NAME', 'aegisflow/scanner-engine')}:"
            f"{os.environ.get('AEGIS_IMAGE_TAG', 'latest')}"
        )

    def _client(self) -> docker.DockerClient:
        return docker.from_env()

    def _log_path(self, scan_id: str) -> str:
        logs_dir = os.environ.get("SCAN_LOGS_DIR", LOGS_DIR)
        os.makedirs(logs_dir, exist_ok=True)
        return os.path.join(logs_dir, f"{scan_id}.log")

    def _persist_logs(self, scan_id: str, container_id: str) -> None:
        record = self.store.get(scan_id)
        if record and record.get("log_file") and os.path.isfile(record["log_file"]):
            return
        client = self._client()
        log_path = self._log_path(scan_id)
        try:
            container = client.containers.get(container_id)
            data = container.logs(tail=10000).decode("utf-8", errors="replace")
        except (NotFound, DockerException):
            return
        try:
            with open(log_path, "w", encoding="utf-8") as fh:
                fh.write(data)
            self.store.update(scan_id, log_file=log_path)
        except OSError:
            pass

    def _read_saved_logs(self, scan_id: str, tail: int) -> str | None:
        record = self.store.get(scan_id)
        if not record:
            return None
        log_file = record.get("log_file") or self._log_path(scan_id)
        if not os.path.isfile(log_file):
            return None
        try:
            with open(log_file, encoding="utf-8", errors="replace") as fh:
                content = fh.read()
            if tail and content.count("\n") > tail:
                return "\n".join(content.splitlines()[-tail:]) + "\n"
            return content
        except OSError:
            return None

    def refresh_statuses(self) -> None:
        client = self._client()
        for record in self.store.list():
            if record.get("status") not in ("running", "queued"):
                continue
            cid = record.get("container_id")
            if not cid:
                continue
            try:
                container = client.containers.get(cid)
                state = container.attrs.get("State", {})
                status = state.get("Status", "")
                if status == "running":
                    continue
                self._persist_logs(record["id"], cid)
                exit_code = state.get("ExitCode", 1)
                self.store.update(
                    record["id"],
                    status="succeeded" if exit_code == 0 else "failed",
                    finished_at=_utc_now(),
                    error=None if exit_code == 0 else f"容器退出码 {exit_code}",
                )
            except NotFound:
                self.store.update(
                    record["id"],
                    status="failed",
                    finished_at=_utc_now(),
                    error="扫描容器已消失（可能被人为删除）",
                )
            except DockerException as exc:
                self.store.update(
                    record["id"],
                    status="failed",
                    finished_at=_utc_now(),
                    error=str(exc),
                )

    def start_scan(
        self, targets: list[str], *, product_name: str | None = None
    ) -> dict[str, Any]:
        validated = validate_targets(targets)
        client = self._client()

        try:
            client.images.get(self.image)
        except NotFound as exc:
            raise RuntimeError(
                f"扫描镜像 {self.image} 不存在，请先执行 deploy 或 aegisctl build"
            ) from exc

        reports_host = _reports_host_path(client)
        scan_id = uuid.uuid4().hex[:12]
        container_name = f"aegisflow-scan-{scan_id}"

        env = {
            "AEGIS_DD_URL": os.environ.get("AEGIS_DD_URL", ""),
            "AEGIS_DD_TOKEN": os.environ.get("AEGIS_DD_TOKEN", ""),
            "AEGIS_PRODUCT_NAME": (
                product_name.strip()
                if product_name and product_name.strip()
                else os.environ.get("AEGIS_PRODUCT_NAME", "AegisFlow-Default-Product")
            ),
            "AEGIS_PRODUCT_TYPE_NAME": os.environ.get(
                "AEGIS_PRODUCT_TYPE_NAME", "Research and Development"
            ),
            "AEGIS_NM_TIMEOUT": os.environ.get("AEGIS_NM_TIMEOUT", "900"),
            "AEGIS_NU_SEVERITY": os.environ.get(
                "AEGIS_NU_SEVERITY", "low,medium,high,critical"
            ),
        }

        entry_args: list[str] = []
        for target in validated:
            entry_args.extend(["--target", target])

        container = client.containers.run(
            self.image,
            command=entry_args,
            detach=True,
            init=True,
            remove=False,
            name=container_name,
            environment=env,
            volumes={reports_host: {"bind": "/output", "mode": "rw"}},
            extra_hosts={"host.docker.internal": "host-gateway"},
            labels={"aegisflow.scan_id": scan_id},
        )

        record = self.store.create(
            scan_id,
            validated,
            container.id,
            container_name,
            product_name=env["AEGIS_PRODUCT_NAME"],
        )
        threading.Thread(
            target=self._watch_container,
            args=(scan_id, container.id),
            daemon=True,
        ).start()
        return record

    def _watch_container(self, scan_id: str, container_id: str) -> None:
        client = self._client()
        exit_code = 1
        try:
            result = client.containers.get(container_id).wait()
            exit_code = int(result.get("StatusCode", 1))
        except NotFound:
            self.store.update(
                scan_id,
                status="failed",
                finished_at=_utc_now(),
                error="扫描容器异常消失",
            )
            return
        except DockerException as exc:
            self.store.update(
                scan_id,
                status="failed",
                finished_at=_utc_now(),
                error=str(exc),
            )
            return
        finally:
            self._persist_logs(scan_id, container_id)
            try:
                client.containers.get(container_id).remove(force=True)
            except (NotFound, DockerException):
                pass

        self.store.update(
            scan_id,
            status="succeeded" if exit_code == 0 else "failed",
            finished_at=_utc_now(),
            error=None if exit_code == 0 else f"容器退出码 {exit_code}",
        )

    def get_logs(self, scan_id: str, tail: int = 200) -> str:
        record = self.store.get(scan_id)
        if not record:
            raise KeyError(scan_id)
        cid = record.get("container_id")
        if cid:
            client = self._client()
            try:
                container = client.containers.get(cid)
                return container.logs(tail=tail).decode("utf-8", errors="replace")
            except NotFound:
                pass
            except DockerException as exc:
                return f"读取日志失败: {exc}"
        saved = self._read_saved_logs(scan_id, tail)
        if saved:
            return saved
        report_hint = (
            "\n\n提示：扫描报告在宿主机 reports/ 目录，"
            "可查看 run_*/SUMMARY.txt 与 nmap/nuclei 结果文件。"
        )
        return f"（扫描容器已结束并销毁，未找到归档日志）{report_hint}"
