# 部署指南

## 前置条件

- Docker Engine + Docker Compose v2
- Linux/macOS：`bash`、`curl`（可选）
- Windows：`deploy.bat` 或 PowerShell 5.1+

## 一键部署

```bash
chmod +x deploy.sh
./deploy.sh
```

Windows（推荐双击 `deploy.bat`）：

```powershell
.\deploy.ps1              # 或 deploy.bat
.\deploy.ps1 -Reset
.\deploy.ps1 -ForceScannerBuild
```

需 **Docker Desktop**（Linux 容器）已启动。构建扫描镜像使用原生 `scripts/build-scanner.ps1`（无需 WSL/Git Bash）。

脚本会：

1. 从 `.env.example` 生成 `.env`（含 `AEGIS_SCAN_API_KEY`）
2. 构建并启动 **scan-gateway**（默认 `8090`）
3. 构建 **scanner-engine** 镜像

## 手动启动

```bash
cp .env.example .env
docker compose up -d --build scan-gateway
./scripts/build-scanner.sh
```

## 环境变量

| 变量 | 说明 | 默认 |
|------|------|------|
| `AEGIS_SCAN_PORT` | 扫描控制台端口 | `8090` |
| `AEGIS_SCAN_API_KEY` | API 鉴权密钥（空=关闭） | deploy 自动生成 |
| `AEGIS_PRODUCT_NAME` | 报告中的产品归类名 | `AegisFlow-Default-Product` |
| `REPORTS_DIR` | 容器内报告路径 | `/reports`（挂载 `./reports`） |
| `AEGIS_BUILD_PROXY` | 构建扫描镜像时的 HTTP 代理 | `http://127.0.0.1:2080` |

## 运维

```bash
docker compose ps
docker compose logs -f scan-gateway
docker compose down              # 停止，保留数据卷
./deploy.sh --reset              # 清除网关任务历史（reports/ 保留）
```

## 常见问题

**Q: 8090 无法访问？**  
检查 `docker compose ps` 中 scan-gateway 是否为 running，端口是否被占用。

**Q: 启动扫描提示镜像不存在？**  
执行 `./scripts/build-scanner.sh` 或 `./deploy.sh` 重新构建。

**Q: 查看报告 404？**  
确认 `reports/run_<scan_id>_*/` 已生成，且扫描任务状态为已完成/失败（非运行中）。
