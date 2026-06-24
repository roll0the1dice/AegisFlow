# AegisFlow（神盾流）· 全容器自动化版

> **解耦设计**：一次性扫描引擎（Nmap + Nuclei）在独立容器中运行，扫描结果持久化到
> `reports/`，由 scan-gateway（8090）提供中文结构化报告看板与 HTML/PDF 导出。

```
  [ 管理员 / CI-CD ]
         │  浏览器扫描控制台 或  docker run --rm
         ▼
┌───────────────────────────────────────────┐
│  扫描引擎容器（运行完毕自动销毁）           │
│  ① 资产探测 Nmap  → nmap_result.xml       │
│  ② 原理扫描 Nuclei → nuclei_result.jsonl  │
│  ③ 本地归档 → reports/run_*/              │
└──────────────────────────┬────────────────┘
                           ▼
┌───────────────────────────────────────────┐
│  scan-gateway（8090）                       │
│  任务管理 · 中文报告 · HTML 导出 / 打印 PDF │
└───────────────────────────────────────────┘
```

## ✨ 特性

- **零残留**：扫描容器 `--rm` 执行完即销毁，扫描节点不留工具与痕迹。
- **全隔离**：每次扫描在独立容器内运行，互不污染。
- **自动化闭环**：探测 → 验证 → 报告看板，无需人工搬运文件。
- **历史审计**：原始 XML/JSON 报告持久化到宿主机 `reports/`。
- **中文报告**：绿盟式结构化报告，支持浏览器查看与打印导出 PDF。

## 📦 项目结构

```
AegisFlow/
├── deploy.sh                 # 一键部署 — Linux/macOS
├── deploy.ps1 / deploy.bat   # 一键部署 — Windows
├── docker-compose.yml        # scan-gateway 编排
├── .env.example
├── scanner-engine/           # 一次性扫描引擎
├── scan-gateway/             # 扫描 Web 控制台 + 报告 API
├── orchestrator/aegisctl.sh  # CLI 辅助工具
├── reports/                  # 宿主机报告目录
└── docs/
```

## 🚀 快速开始（Windows）

> **授权前提**：仅用于已获得书面授权的安全评估。

1. 安装并启动 [Docker Desktop](https://www.docker.com/products/docker-desktop/)（**Linux 容器**模式）
2. 克隆/解压本项目，**双击 `deploy.bat`**
3. 等待完成后浏览器自动打开 `http://localhost:8090`
4. 粘贴终端里显示的 **API Key** → 输入目标 `scanme.nmap.org` → **启动扫描** → **查看报告**

```powershell
.\deploy.ps1                      # 部署并打开浏览器
.\deploy.ps1 -ForceScannerBuild   # 强制重建扫描镜像
```

## 🚀 快速开始（Linux / macOS）

```bash
chmod +x deploy.sh
./deploy.sh
```

打开 `http://localhost:8090`，输入 API Key，扫描后在任务卡片点击 **查看报告**。

命令行扫描（可选）：

```bash
./orchestrator/aegisctl.sh scan --target scanme.nmap.org
```

## 🧰 aegisctl 命令

```text
aegisctl gateway  up | down | purge | logs | status
aegisctl build
aegisctl scan   --target <IP/网段/域名> [...]
aegisctl help
```

## ⚖️ 授权与免责

本项目为安全评估工具链。使用者需确保已获得目标资产所有者的**书面授权**，
并遵守所在地区关于网络安全扫描的法律法规。

## 📄 License

MIT
