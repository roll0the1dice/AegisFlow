"""AegisFlow scan gateway — web UI + API to trigger scanner containers."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from app.scanner import ScanRunner, ScanStore

STATIC_DIR = Path(__file__).parent / "static"
SCANS_DB = os.environ.get("SCANS_DB", "/data/scans.json")

app = FastAPI(title="AegisFlow Scan Gateway", version="1.0.0")
store = ScanStore(SCANS_DB)
runner = ScanRunner(store)

API_KEY = os.environ.get("AEGIS_SCAN_API_KEY", "").strip()
DD_PORT = os.environ.get("AEGIS_DD_PORT", os.environ.get("DD_PORT", "8080"))


class ScanCreate(BaseModel):
  targets: list[str] = Field(..., min_length=1, description="IP / CIDR / 域名列表")
  product_name: str | None = Field(None, max_length=128, description="本次扫描在控制中心的产品归类名")


def require_api_key(x_api_key: Annotated[str | None, Header()] = None) -> None:
  if not API_KEY:
    return
  if x_api_key != API_KEY:
    raise HTTPException(status_code=401, detail="无效的 API Key")


@app.get("/api/health")
def health() -> dict[str, str]:
  return {"status": "ok"}


@app.get("/api/config")
def config() -> dict[str, object]:
  return {
    "product_name": os.environ.get("AEGIS_PRODUCT_NAME", "AegisFlow-Default-Product"),
    "dd_url": f"http://localhost:{DD_PORT}",
    "requires_auth": bool(API_KEY),
    "image": f"{os.environ.get('AEGIS_IMAGE_NAME', 'aegisflow/scanner-engine')}:{os.environ.get('AEGIS_IMAGE_TAG', 'latest')}",
  }


@app.get("/api/scans")
def list_scans(_: None = Depends(require_api_key)) -> list[dict]:
  runner.refresh_statuses()
  return store.list()


@app.get("/api/scans/{scan_id}")
def get_scan(scan_id: str, _: None = Depends(require_api_key)) -> dict:
  runner.refresh_statuses()
  record = store.get(scan_id)
  if not record:
    raise HTTPException(status_code=404, detail="扫描任务不存在")
  return record


@app.get("/api/scans/{scan_id}/logs")
def scan_logs(scan_id: str, _: None = Depends(require_api_key)) -> dict[str, str]:
  try:
    return {"logs": runner.get_logs(scan_id)}
  except KeyError as exc:
    raise HTTPException(status_code=404, detail="扫描任务不存在") from exc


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
