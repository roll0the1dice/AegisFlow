# AegisFlow 部署指南

> 对应 `TODO.txt` → **二、详细实施步骤 → Phase 1 / Phase 2**

## TL;DR — 一键部署

如果你只想最快跑起来，项目根目录的一键脚本会自动完成下面 Phase 1–4
的全部步骤（生成强密钥、启动控制中心、等待就绪、自动取 API Token 回填、
构建扫描镜像），幂等可重跑：

**Linux / macOS：**
```bash
chmod +x deploy.sh
./deploy.sh
```

**Windows（原生，无需 bash/WSL）：**
```powershell
.\deploy.bat            # 双击亦可，自动绕过 PowerShell 执行策略
```

成功后**推荐在浏览器中发起扫描**：

1. 打开 `http://localhost:8090`（扫描控制台，端口见 `.env` 的 `AEGIS_SCAN_PORT`）
2. 输入 `.env` 中的 `AEGIS_SCAN_API_KEY`（若已启用鉴权）
3. 填写目标 → **启动扫描** → 查看任务状态与日志 → 点击 **漏洞看板**

命令行扫描（CI/CD 或高级用法，可选）：

```bash
# Linux/macOS
./orchestrator/aegisctl.sh scan --target <IP/网段/域名>
# Windows（需 Git for Windows 提供 bash，或 WSL）
orchestrator\aegisctl.bat scan --target <IP/网段/域名>
```

> 自动获取 API Token 失败时，脚本会提示你手动登录控制中心复制 Token
> 回填到 `.env` 的 `AEGIS_DD_TOKEN`（即下文 Phase 4）。
>
> Windows 一键脚本（`deploy.ps1`）兼容 Windows PowerShell 5.1（Win10/11 自带）
> 与 PowerShell 7+，已带 UTF-8 BOM，中文输出正常。

下面是分步说明，便于理解每一步在做什么，或在脚本失败时人工排查。

---

## 前置要求

- Linux 服务器（推荐 Ubuntu Server 22.04+，本文档亦兼容 macOS / Windows + Docker Desktop）
- Docker Engine 24+ 及 Docker Compose v2
- 至少 4 GB 可用内存、20 GB 可用磁盘（控制中心初始化占用）
- 扫描引擎容器需要出网访问 GitHub（拉取 Nuclei）与控制中心地址

> ⚠️ **授权前提**：本系统仅用于已获得书面授权的安全评估。对未授权目标
> 进行端口扫描 / 漏洞验证可能违反当地法律。请在合规范围内使用。

---

## Phase 1：宿主机基础环境与目录规划

### 1.1 准备基础系统

以 Ubuntu Server 为例：

```bash
sudo apt update && sudo apt upgrade -y
```

### 1.2 安装容器运行时

```bash
# 安装 Docker Engine + Compose 插件
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"   # 注销重登后生效
docker --version && docker compose version
```

Windows / macOS：安装 **Docker Desktop** 即可。

### 1.3 规划项目目录

```bash
git clone <your-repo-or-copy> AegisFlow && cd AegisFlow
```

目录已规划完毕（见 `docs/01-architecture.md` 第 4 节）。其中：

- `reports/` —— 历史扫描报告持久化目录（数据卷映射目标）。
- `.env` —— 运行参数（从 `.env.example` 复制）。

### 1.4 配置环境变量

```bash
cp .env.example .env
```

编辑 `.env`，重点关注：

| 变量 | 说明 | 建议 |
|------|------|------|
| `DD_DATABASE_PASSWORD` | PostgreSQL 口令 | 改为强随机口令 |
| `DD_SECRET_KEY` | Django 密钥 | `LC_ALL=C < /dev/urandom tr -dc '[:alnum:]' \| head -c 80` |
| `DD_CREDENTIAL_AES_256_KEY` | 凭据加密密钥 | 同上方式生成 |
| `DD_ADMIN_PASSWORD` | 控制中心管理员口令 | 改为强口令 |
| `AEGIS_DD_URL` | 控制中心可达地址 | 本机：`http://host.docker.internal:8080` |
| `AEGIS_DD_TOKEN` | 上送用 API Token | **Phase 4 获取后回填** |

---

## Phase 2：部署常驻控制中心（DefectDojo）

### 2.1 启动持久化集群

```bash
./orchestrator/aegisctl.sh center up
# 等价于: docker compose up -d
```

该命令会依次拉取并启动数据库、缓存、后台调度器和前端 Web 平台。

### 2.2 监控初始化日志获取管理员密码

> 对应 Phase 2 第 3 步：系统会生成随机的管理员初始密码。

```bash
./orchestrator/aegisctl.sh center init-logs
# 或直接看日志:
docker compose logs initializer 2>&1 | grep -i password
```

如果你在 `.env` 中显式设置了 `DD_ADMIN_PASSWORD`，则使用该口令登录；
否则记录日志中的随机口令。

### 2.3 验证 Web 服务

首次初始化约需 **1–3 分钟**（数据库迁移 + 索引重建）。然后：

```bash
./orchestrator/aegisctl.sh center status   # 所有服务应为 healthy/running
```

浏览器访问 `http://<server-ip>:8080`，使用默认管理员账号
（`admin` 或你在 `.env` 中设置的 `DD_ADMIN_USER`）+ 口令登录，确认控制台正常。

---

## Phase 3：构建扫描引擎镜像（镜像只需构建一次）

```bash
./orchestrator/aegisctl.sh build
# 等价于: docker build -t aegisflow/scanner-engine:latest scanner-engine/
```

构建过程会安装 Nmap 并下载最新稳定版 Nuclei 二进制。完成后本地即有镜像：

```bash
docker images aegisflow/scanner-engine
```

> 若构建时拉取 Nuclei 较慢，可在 `.env` 中设置
> `AEGIS_IMAGE_TAG` 并通过构建参数 `--build-arg NUCLEI_VERSION=x.x.x` 指定版本。

---

## Phase 4：安全通道鉴权配置

> 对应 Phase 4：获取身份密钥，用于扫描容器向控制中心推送数据时的身份校验。

1. 浏览器登录控制中心。
2. 右上角用户头像 → **API key**（或 **Profile → API Key**）。
3. 复制 / 生成专属于管理员账户的 API Key。
4. 写回 `.env`：

   ```bash
   AEGIS_DD_TOKEN=<刚才复制的 key>
   ```
   （同时 `DD_API_KEY` 可填同值以便记录。）

完成后即可进入 Phase 5 执行扫描（推荐 Web 控制台，见 [`03-usage.md`](03-usage.md) 第 1 节）。

---

## Phase 5：扫描 Web 控制台（推荐）

部署完成后，扫描网关随 `docker compose up` 一并启动：

| 项目 | 说明 |
|------|------|
| 地址 | `http://localhost:<AEGIS_SCAN_PORT>`（默认 `8090`） |
| 鉴权 | `.env` 的 `AEGIS_SCAN_API_KEY`（deploy 脚本自动生成；留空则免鉴权） |
| 能力 | 填写 IP/CIDR/域名 → 启动扫描 → 任务列表 / 实时日志 → 跳转漏洞看板 |

> 一键部署脚本在自动回填 `AEGIS_DD_TOKEN` 后会**重启 scan-gateway**，
> 确保 Web 发起的扫描能正确上送控制中心。

手动修改 `.env` 中的 `AEGIS_DD_TOKEN` 后，请执行：

```bash
docker compose up -d scan-gateway
```

---

## 常见问题

**Q: 控制中心启动后 8080 一直 502？**
A: `uwsgi` 还在等 `initializer` 完成首次迁移。`docker compose logs initializer` 看是否完成，
   `initializer` 退出（exit 0）后 `uwsgi` 才会启动并监听。一般 3 分钟内恢复。

**Q: 扫描容器上送报告返回 401？**
A: `AEGIS_DD_TOKEN` 与控制中心生成的 API Key 不一致，或 Key 被禁用。重新获取并回填。

**Q: Linux 上扫描容器连不上 host.docker.internal？**
A: `aegisctl scan` 已自动加 `--add-host=host.docker.internal:host-gateway`。
   若仍失败，把 `.env` 的 `AEGIS_DD_URL` 改为宿主机内网 IP。
