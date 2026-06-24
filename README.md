# AegisFlow（神盾流）· 全容器自动化版

> **解耦设计**：持久化的漏洞管理控制台（OWASP DefectDojo）与一次性运行的扫描引擎
> （Nmap + Nuclei）分离，通过 API 轻量级数据传递，实现「零残留、全隔离、自动化闭环」
> 的安全评估流程。

```
  [ 管理员 / CI-CD ]
         │  浏览器扫描控制台 或  docker run --rm
         ▼
┌───────────────────────────────────────────┐
│  扫描引擎容器（运行完毕自动销毁）           │
│  ① 资产探测 Nmap  → nmap_result.xml       │
│  ② 原理扫描 Nuclei → nuclei_result.json   │
│  ③ 自动上送 ─────────────┐               │
└──────────────────────────┼───────────────┘
                           ▼  API
┌───────────────────────────────────────────┐
│  控制中心集群（常驻）                       │
│  [API] → [去重解析] → [PostgreSQL]        │
│  → 漏洞看板 / 等保报告 / PDF / Word        │
└───────────────────────────────────────────┘
```

## ✨ 特性

- **零残留**：扫描容器 `--rm` 执行完即销毁，扫描节点不留工具与痕迹。
- **全隔离**：每次扫描在独立容器内运行，互不污染。
- **自动化闭环**：探测 → 验证 → 上送 → 看板，无需人工搬运文件。
- **历史审计**：原始 XML/JSON 报告持久化到宿主机 `reports/`，容器销毁不丢数据。
- **可视化运营**：基于 DefectDojo 的漏洞去重、五级评级、报文证据、合规导出。

## 📦 项目结构

```
AegisFlow/
├── deploy.sh                 # 一键部署 — Linux/macOS
├── deploy.ps1 / deploy.bat   # 一键部署 — Windows（原生 PowerShell，无需 bash）
├── docker-compose.yml        # 控制中心常驻集群编排（官方 DefectDojo 镜像）
├── .env.example              # 环境变量模板（compose 自动读取）
├── scanner-engine/           # 一次性扫描引擎（Phase 3）
│   ├── Dockerfile
│   ├── entrypoint.sh
│   └── lib/{common,recon,vuln,sync}.sh
├── orchestrator/             # 一键启动器（Phase 5）
│   ├── aegisctl.sh
│   └── aegisctl.bat
├── scan-gateway/             # 扫描 Web 控制台（浏览器发起扫描）
│   ├── Dockerfile
│   └── app/                  # FastAPI + 静态前端
├── reports/                  # 宿主机数据卷（历史报告）
└── docs/
    ├── 01-architecture.md    # 架构设计
    ├── 02-deployment.md      # 部署指南
    ├── 03-usage.md           # 使用手册
    └── 04-operations.md      # 运营与可视化
```

## 🚀 快速开始

> 完整步骤见 [`docs/02-deployment.md`](docs/02-deployment.md)。
> **授权前提**：仅用于已获得书面授权的安全评估。

### 方式 A：一键部署（推荐）

一键脚本会自动完成：生成强随机密钥 → 启动控制中心 → 等待就绪 →
自动获取 API Token 并回填 → 构建扫描镜像。幂等可重跑。

**Linux / macOS：**
```bash
chmod +x deploy.sh
./deploy.sh                    # 完整一键部署
# ./deploy.sh --center-only    只起控制中心，不构建扫描镜像
# ./deploy.sh --reset          ⚠ 清空数据卷后全新部署
```

**Windows（原生，无需 bash/WSL）：**
```powershell
# 方式1：双击 deploy.bat（最简单，自动绕过执行策略）
# 方式2：PowerShell 命令行
.\deploy.bat                   # 完整一键部署
.\deploy.bat -CenterOnly       # 只起控制中心
.\deploy.bat -Reset            # ⚠ 清空数据卷后全新部署
# 等价于：
powershell -ExecutionPolicy Bypass -File deploy.ps1
```

部署完成后，**推荐在浏览器中发起扫描**（无需命令行）：

1. 打开 **扫描控制台** `http://localhost:8090`（端口由 `.env` 的 `AEGIS_SCAN_PORT` 决定）
2. 若启用了鉴权，输入 `.env` 中的 `AEGIS_SCAN_API_KEY`
3. 填写扫描目标（每行一个 IP / 网段 / 域名）→ 点击 **启动扫描**
4. 在任务列表中查看状态与实时日志，完成后点击 **漏洞看板** 查看结果

命令行扫描（CI/CD 或高级用法，可选）：

```bash
# Linux/macOS
./orchestrator/aegisctl.sh scan --target 192.168.1.0/24
# Windows（需 Git for Windows 提供 bash，或启用 WSL）
orchestrator\aegisctl.bat scan --target 192.168.1.0/24
```

### 方式 B：分步手动操作

```bash
cp .env.example .env
# 编辑 .env：改数据库口令、生成 DD_SECRET_KEY、填控制中心地址

./orchestrator/aegisctl.sh center up           # 启动控制中心（1–3 分钟）
./orchestrator/aegisctl.sh center init-logs    # 取管理员密码
# 访问 http://localhost:8080 登录 → Profile → API Key，回填 .env 的 AEGIS_DD_TOKEN

./orchestrator/aegisctl.sh build               # 构建扫描引擎镜像
# 浏览器打开 http://localhost:8090 发起扫描（推荐）
./orchestrator/aegisctl.sh scan --target 192.168.1.0/24   # 命令行扫描（可选）
# 报告写入 reports/run_xxx/，同时自动上送控制中心
```

浏览器访问 `http://localhost:8080` → Dashboard → 按 `AEGIS_PRODUCT_NAME`
找到对应产品 → 查看漏洞、报文证据、导出报告。

详见 [`docs/03-usage.md`](docs/03-usage.md) 与 [`docs/04-operations.md`](docs/04-operations.md)。

## 🧰 aegisctl 命令

```text
aegisctl center  up | down | purge | logs | status | init-logs
aegisctl build
aegisctl scan   --target <IP/网段/域名> [...] [-e KEY=VAL ...]
aegisctl help
```

Windows 下使用 `orchestrator/aegisctl.bat`（自动转交 bash / wsl）。

## 🗺️ 与 TODO 设计的对应

| TODO 阶段 | 实现 |
|-----------|------|
| Phase 1 宿主机环境与目录规划 | 根目录 + `docker-compose.yml` + `.env.example` |
| Phase 2 常驻控制中心 | `docker-compose.yml`（官方 DefectDojo 7 服务） |
| Phase 3 扫描引擎镜像 | `scanner-engine/`（Dockerfile + entrypoint + lib） |
| Phase 4 鉴权密钥 | `.env` 的 `AEGIS_DD_TOKEN`（deploy 脚本自动回填） |
| Phase 5 容器化扫描 | `scan-gateway/` Web 控制台 + `orchestrator/aegisctl.sh scan`（CLI 可选） |
| Phase 6 可视化运营 | `docs/04-operations.md` |

## ⚖️ 授权与免责

本项目为安全评估工具链。使用者需确保：

- 已获得目标资产所有者的**书面授权**；
- 遵守所在地区关于网络安全扫描的法律法规；
- 不用于未授权渗透、DoS、大规模探测等非法用途。

对滥用本工具造成的任何后果，作者不承担责任。

## 📄 License

MIT
