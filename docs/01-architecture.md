# AegisFlow（神盾流）架构设计

> 对应 `TODO.txt` → **一、AegisFlow 系统架构设计**

## 1. 设计哲学：解耦

AegisFlow 的核心是**把"持久化的漏洞管理控制台"与"临时运行的扫描引擎"分离**，
通过 API 进行轻量级数据传递。这样做到：

- **零残留**：扫描容器 `--rm` 执行完即销毁，不在扫描节点留下工具与痕迹。
- **全隔离**：每次扫描在独立容器内运行，互不污染。
- **自动化闭环**：探测 → 验证 → 上送 → 看板，无需人工搬运文件。

## 2. 核心组件

### 2.1 AegisFlow 控制中心（Persistent Cluster）

- 基于 **OWASP DefectDojo** 容器集群构建。
- 组件构成：

| 组件 | compose 服务 | 职责 |
|------|------|------|
| Web 门户（反代） | `nginx` | 对外 8080/8443，转发至 uwsgi |
| 主应用（Django+uWSGI） | `uwsgi` | 看板、漏洞生命周期管理、报告导出 |
| 后台任务队列 | `celeryworker` / `celerybeat` | 报告解析、去重、定时调度 |
| 缓存 / Broker | `valkey` | Celery broker、会话缓存 |
| 持久化数据库 | `postgres` | 结构化漏洞数据 |
| 引导器（一次性） | `initializer` | 建表、注入管理员账号 |

- **职责**：接收扫描结果、去重过滤、生成漏洞看板、展示系统拓扑、
  导出合规报告、跟踪漏洞生命周期。

### 2.2 AegisFlow 扫描引擎（Ephemeral Scanner）

- **一次性（On-Demand）** 运行的轻量级 Linux 容器镜像（Alpine + Nmap + Nuclei）。
- **职责**：接收目标 → 执行流水线（资产探测 + 原理扫描）→ 生成报告 →
  自动通过 API 上送到控制中心。
- 生命周期：`docker run --rm` 拉起 → 执行 → 退出即销毁。

### 2.3 扫描网关（Scan Gateway）

- **常驻** Web 服务（FastAPI + 静态前端），默认端口 `8090`（`AEGIS_SCAN_PORT`）。
- **职责**：在浏览器中填写扫描目标并一键启动；通过宿主机 Docker 套接字拉起一次性扫描容器；任务列表、状态轮询、实时日志查看。
- 可选 API Key 鉴权（`AEGIS_SCAN_API_KEY`），防止未授权用户发起扫描。
- 与 `aegisctl scan` 等价：均调用同一扫描引擎镜像，结果写入 `reports/` 并自动上送控制中心。

### 2.4 宿主机数据卷（Host Volume）

- 扫描引擎容器与宿主机之间建立本地目录映射：`./reports:/output`。
- **职责**：即使扫描容器被销毁，所有扫描原始数据、XML 和 JSON 报告
  依然安全持久化在宿主机磁盘，作为历史审计留存。

## 3. 数据流向

```
  [ 管理员 / CI-CD ]
         │
         ├── 浏览器 → 扫描网关 (8090) ── docker run ──┐
         └── aegisctl scan（CLI，可选）───────────────┤
                                                      ▼
┌────────────────────────────────────────────────────────┐
│  AegisFlow 扫描引擎容器 (运行完毕后自动销毁)             │
│                                                        │
│  1. 资产探测 (Nmap) ──► 生成 nmap_result.xml            │
│  2. 原理扫描 (Nuclei) ──► 生成 nuclei_result.json        │
│                                                        │
│  3. 自动同步模块 ──────────────────────┐               │
└────────────────────────────────────────│───────────────┘
                                         │ (通过 API 传输)
                                         ▼
┌────────────────────────────────────────────────────────┐
│  AegisFlow 控制中心容器集群 (常驻运行)                  │
│                                                        │
│  [API 接收端] ──► [数据解密与去重] ──► [PostgreSQL]    │
│                                            │           │
│  [等保合规报告 / PDF / Word / Excel] ◄─────┘           │
└────────────────────────────────────────────────────────┘
```

## 4. 项目目录结构

```
AegisFlow/
├── deploy.{sh,ps1,bat}       # 一键部署脚本（推荐入口）
├── docker-compose.yml        # 控制中心常驻集群编排（官方 DefectDojo 镜像）
├── .env.example              # 环境变量模板（compose 自动读取）
├── README.md                 # 快速开始
│
├── scanner-engine/           # 一次性扫描引擎（Phase 3）
│   ├── Dockerfile            # 容器构建蓝图
│   ├── entrypoint.sh         # 流水线编排入口
│   └── lib/
│       ├── common.sh         # 横幅、日志、参数解析
│       ├── recon.sh          # 阶段1：Nmap 资产探测
│       ├── vuln.sh           # 阶段2：Nuclei 原理扫描
│       └── sync.sh           # 阶段3：向控制中心上送
│
├── orchestrator/             # 一键启动器（Phase 5，CLI 可选）
│   ├── aegisctl.sh           # 统一控制脚本（center/build/scan）
│   └── aegisctl.bat          # Windows 包装器
│
├── scan-gateway/             # 扫描 Web 控制台（浏览器发起扫描）
│   ├── Dockerfile
│   └── app/                  # FastAPI API + static 前端
│
├── reports/                  # 宿主机数据卷（持久化历史报告）
│
└── docs/                     # 文档
    ├── 01-architecture.md    # 本文档
    ├── 02-deployment.md      # 部署指南
    ├── 03-usage.md           # 使用手册
    └── 04-operations.md      # 运营与可视化
```

## 5. 与 TODO.txt 的映射

| TODO 阶段 | 落地位置 |
|-----------|----------|
| Phase 1 宿主机环境与目录规划 | 项目根目录 + `docker-compose.yml` + `.env.example` |
| Phase 2 部署常驻控制中心 | `docker-compose.yml`（官方 DefectDojo 7 个服务） |
| Phase 3 构建扫描引擎镜像 | `scanner-engine/`（Dockerfile + entrypoint + lib） |
| Phase 4 安全通道鉴权配置 | `.env` 的 `AEGIS_DD_TOKEN`（deploy 脚本自动回填） |
| Phase 5 执行容器化扫描 | `scan-gateway/` Web 控制台 + `orchestrator/aegisctl.sh scan` |
| Phase 6 资产漏洞可视化运营 | `docs/04-operations.md` |
