# 架构设计

## 概述

AegisFlow 将 **一次性扫描引擎** 与 **scan-gateway 报告看板** 解耦：

- 扫描在 ephemeral 容器内完成（Nmap → Nuclei），结束后 `--rm` 销毁
- 原始结果写入宿主机 `reports/run_*/`
- scan-gateway 解析 XML/JSONL，提供中文结构化报告与 HTML 导出

## 组件

```
┌─────────────────┐     docker.sock      ┌──────────────────┐
│  scan-gateway   │ ──────────────────►  │ scanner-engine   │
│  :8090          │     run --rm         │ (ephemeral)      │
└────────┬────────┘                      └────────┬─────────┘
         │ read reports/                          │ write /output
         └──────────────────┬─────────────────────┘
                            ▼
                     ./reports/run_*/
```

### scan-gateway

- FastAPI + 静态前端
- 任务状态：`/data/scans.json`
- 报告解析：`report_parser.py` → 统一 JSON → Jinja2 HTML
- 通过 Docker 套接字拉起 `aegisflow/scanner-engine`

### scanner-engine

- `entrypoint.sh` 编排三阶段：recon → vuln → sync（本地归档）
- 产物：Nmap XML、Nuclei JSONL、SUMMARY.txt

## 报告关联

网关启动扫描时注入 `AEGIS_SCAN_ID`，运行目录命名为：

`run_<scan_id>_<YYYYMMDD_HHMMSS>`

## 目录结构

见根目录 `README.md`。

## 与历史 Phase 对应

| 阶段 | 实现 |
|------|------|
| 扫描引擎 | `scanner-engine/` |
| 扫描控制台 | `scan-gateway/` |
| 报告看板 | `report_parser.py` + `templates/report.html` |
| 部署 | `deploy.sh` / `docker-compose.yml` |
