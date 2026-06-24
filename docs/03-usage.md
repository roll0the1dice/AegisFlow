# 使用手册

## 浏览器扫描（推荐）

1. 打开 `http://localhost:8090`（或 `.env` 中 `AEGIS_SCAN_PORT`）
2. 若启用鉴权，输入 `AEGIS_SCAN_API_KEY`
3. 每行填写一个目标（IP / CIDR / 域名）
4. 可选填写 **产品归类**（写入报告元数据）
5. 点击 **启动扫描**
6. 在任务列表查看状态、日志；完成后点击 **查看报告**

报告支持：对话框预览、新标签打开、导出 HTML、浏览器打印 PDF。

## 命令行扫描

```bash
./orchestrator/aegisctl.sh build
./orchestrator/aegisctl.sh scan --target scanme.nmap.org
./orchestrator/aegisctl.sh scan --target 192.168.1.0/24 --target example.com
```

产物目录：`reports/run_<scan_id>_<timestamp>/`（经网关发起时含 scan_id）。

## 报告 API

| 接口 | 说明 |
|------|------|
| `GET /api/scans/{id}/report` | JSON 报告 |
| `GET /api/scans/{id}/report/html` | HTML 报告（`?download=1` 下载） |
| `GET /api/reports` | 历史 run 目录列表 |

鉴权：请求头 `X-API-Key: <AEGIS_SCAN_API_KEY>`（未配置密钥时无需）。

## 单次扫描产物

| 文件 | 说明 |
|------|------|
| `SUMMARY.txt` | 文本摘要（含 scan_id、目标、时间） |
| `nmap_result.xml` | Nmap 合并 XML |
| `nuclei_result.jsonl` | Nuclei JSON Lines |
| `nmap_result_<tgt>.xml` | 单目标 Nmap（可选） |
| `nuclei_result_<tgt>.jsonl` | 单目标 Nuclei（可选） |

## CI/CD 示例

```yaml
# GitLab CI 片段
scan:
  script:
    - docker run --rm
        -v "$CI_PROJECT_DIR/reports:/output"
        aegisflow/scanner-engine:latest
        --target "$SCAN_TARGET"
```

通过 scan-gateway API 触发：

```bash
curl -X POST http://scan-gateway:8090/api/scans \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $AEGIS_SCAN_API_KEY" \
  -d '{"targets":["192.168.1.10"]}'
```

## 环境变量（扫描容器）

| 变量 | 默认 | 说明 |
|------|------|------|
| `AEGIS_PRODUCT_NAME` | `AegisFlow-Default-Product` | 报告产品名 |
| `AEGIS_NM_TIMEOUT` | `900` | Nmap 单主机超时（秒） |
| `AEGIS_NU_SEVERITY` | `low,medium,high,critical` | Nuclei 严重度过滤 |
| `AEGIS_SCAN_ID` | — | 由 scan-gateway 注入，关联任务与报告目录 |
