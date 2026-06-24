"""AegisFlow scan gateway — web UI + API to trigger scanner containers."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field

from app.report_render import build_report_context
from app.report_store import ReportStore
from app.scanner import ScanRunner, ScanStore

STATIC_DIR = Path(__file__).parent / "static"
TEMPLATES_DIR = Path(__file__).parent / "templates"
SCANS_DB = os.environ.get("SCANS_DB", "/data/scans.json")
REPORTS_DIR = os.environ.get("REPORTS_DIR", "/reports")

app = FastAPI(title="AegisFlow Scan Gateway", version="1.0.0")
templates = Jinja2Templates(directory=str(TEMPLATES_DIR))
store = ScanStore(SCANS_DB)
runner = ScanRunner(store)
report_store = ReportStore(REPORTS_DIR)

API_KEY = os.environ.get("AEGIS_SCAN_API_KEY", "").strip()


class ScanCreate(BaseModel):
  targets: list[str] = Field(..., min_length=1, description="IP / CIDR / 域名列表")
  product_name: str | None = Field(None, max_length=128, description="本次扫描在报告中的产品归类名")


def require_api_key(x_api_key: Annotated[str | None, Header()] = None) -> None:
  if not API_KEY:
    return
  if x_api_key != API_KEY:
    raise HTTPException(status_code=401, detail="无效的 API Key")


def _get_scan_record(scan_id: str) -> dict:
  runner.refresh_statuses()
  record = store.get(scan_id)
  if not record:
    raise HTTPException(status_code=404, detail="扫描任务不存在")
  return record


def _get_scan_report(scan_id: str) -> dict:
  record = _get_scan_record(scan_id)
  report = report_store.get_report(scan_id, record)
  if not report:
    raise HTTPException(status_code=404, detail="扫描报告未找到（运行目录可能尚未生成）")
  return report


@app.get("/api/health")
def health() -> dict[str, str]:
  return {"status": "ok"}


@app.get("/api/config")
def config() -> dict[str, object]:
  return {
    "product_name": os.environ.get("AEGIS_PRODUCT_NAME", "AegisFlow-Default-Product"),
    "requires_auth": bool(API_KEY),
    "image": f"{os.environ.get('AEGIS_IMAGE_NAME', 'aegisflow/scanner-engine')}:{os.environ.get('AEGIS_IMAGE_TAG', 'latest')}",
    "report_enabled": True,
    "reports_dir": REPORTS_DIR,
  }


@app.get("/api/scans")
def list_scans(_: None = Depends(require_api_key)) -> list[dict]:
  runner.refresh_statuses()
  return store.list()


@app.get("/api/scans/{scan_id}")
def get_scan(scan_id: str, _: None = Depends(require_api_key)) -> dict:
  return _get_scan_record(scan_id)


@app.get("/api/scans/{scan_id}/logs")
def scan_logs(scan_id: str, _: None = Depends(require_api_key)) -> dict[str, str]:
  try:
    return {"logs": runner.get_logs(scan_id)}
  except KeyError as exc:
    raise HTTPException(status_code=404, detail="扫描任务不存在") from exc


@app.get("/api/scans/{scan_id}/report")
def get_scan_report_json(scan_id: str, _: None = Depends(require_api_key)) -> dict:
  return _get_scan_report(scan_id)


@app.get("/api/scans/{scan_id}/report/html", response_class=HTMLResponse)
def get_scan_report_html(
  scan_id: str,
  request: Request,
  download: int = Query(0, ge=0, le=1),
  _: None = Depends(require_api_key),
) -> HTMLResponse:
  report = _get_scan_report(scan_id)
  context = build_report_context(report)
  context["request"] = request
  template = templates.env.get_template("report.html")
  content = template.render(**context)
  headers: dict[str, str] = {}
  if download:
    filename = f"aegisflow-report-{scan_id}.html"
    headers["Content-Disposition"] = f'attachment; filename="{filename}"'
  return HTMLResponse(content=content, headers=headers, media_type="text/html; charset=utf-8")


@app.get("/api/reports")
def list_reports(_: None = Depends(require_api_key)) -> list[dict]:
  runs = report_store.list_run_dirs()
  scans_by_id = {item["id"]: item for item in store.list()}
  merged: list[dict] = []
  for run in runs:
    entry = dict(run)
    scan_id = entry.get("scan_id")
    if scan_id and scan_id in scans_by_id:
      entry["scan"] = scans_by_id[scan_id]
    merged.append(entry)
  return merged


@app.post("/api/scans", status_code=201)
def create_scan(body: ScanCreate, _: None = Depends(require_api_key)) -> dict:
  try:
    return runner.start_scan(body.targets, product_name=body.product_name)
  except ValueError as exc:
    raise HTTPException(status_code=400, detail=str(exc)) from exc
  except RuntimeError as exc:
    raise HTTPException(status_code=503, detail=str(exc)) from exc
  except Exception as exc:  # noqa: BLE001 — surface docker errors to UI
    raise HTTPException(status_code=500, detail=f"启动扫描失败: {exc}") from exc


@app.get("/")
def index() -> FileResponse:
  return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
