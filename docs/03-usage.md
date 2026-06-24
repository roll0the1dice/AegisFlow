# AegisFlow 使用手册

> 对应 `TODO.txt` → **二、详细实施步骤 → Phase 5（执行容器化自动化扫描）**

## 1. 浏览器扫描控制台（推荐）

部署完成后，无需命令行即可发起扫描：

1. 打开 **扫描控制台**：`http://localhost:8090`（端口由 `.env` 的 `AEGIS_SCAN_PORT` 决定）
2. 若页面提示 API 鉴权，输入 `.env` 中的 `AEGIS_SCAN_API_KEY`（deploy 脚本部署完成时会打印）
3. 在 **扫描目标** 文本框中每行填写一个 IP、CIDR 网段或域名
4. 可选修改 **产品归类**，控制在 DefectDojo 看板中的资产分组名称
5. 点击 **启动扫描** —— 后台会通过 Docker 拉起一次性扫描容器（与 `aegisctl scan` 等价）
6. 右侧 **扫描任务** 列表自动刷新；运行中可点 **查看实时日志** 观测 Nmap / Nuclei 进度
7. 任务 **已完成** 后，点击页头 **漏洞看板 →** 在 DefectDojo 中查看去重后的漏洞

> ⚠️ 仅扫描已获得书面授权的资产。Web 控制台与 CLI 使用同一套引擎与上送逻辑。

---

## 2. aegisctl 命令速查（CLI / CI 可选）

```text
aegisctl center  up | down | purge | logs | status | init-logs   # 控制中心生命周期
aegisctl build                                                    # 构建扫描引擎镜像
aegisctl scan   --target <IP/网段/域名> [...] [选项]               # 一键启动扫描
aegisctl help                                                     # 帮助
```

Windows 用户使用 `aegisctl.bat`（自动转交 bash / wsl），参数一致。

---

## 3. 执行一次扫描（Phase 5 完整流程 · CLI）

### 3.1 前置确认

```bash
# 1) 控制中心在跑
aegisctl center status

# 2) .env 中已回填 AEGIS_DD_TOKEN（Phase 4）
grep AEGIS_DD_TOKEN .env
```

### 3.2 一键启动扫描容器

> 对应 Phase 5 第 1 步「关键运行时参数配置」。

```bash
# 扫描单个 IP
aegisctl scan --target 192.168.1.10

# 扫描网段
aegisctl scan --target 192.168.1.0/24

# 扫描多个目标（域名 / IP / 网段混合）
aegisctl scan --target example.com --target 10.0.0.5 --target 172.16.0.0/28

# 临时覆盖参数（不修改 .env）
aegisctl scan --target example.com \
    -e AEGIS_PRODUCT_NAME="公开资产-外网" \
    -e AEGIS_NU_SEVERITY="high,critical"
```

`aegisctl scan` 实际执行的等价命令（便于理解）：

```bash
docker run --init -it --rm \
  --add-host=host.docker.internal:host-gateway \
  -e AEGIS_DD_URL=http://host.docker.internal:8080 \
  -e AEGIS_DD_TOKEN=<token> \
  -e AEGIS_PRODUCT_NAME=AegisFlow-Default-Product \
  -v "$(pwd)/reports:/output" \
  aegisflow/scanner-engine:latest \
  --target 192.168.1.10
```

关键运行时参数说明：

| 参数 | 作用 | 对应 TODO |
|------|------|-----------|
| `--rm` | 运行完毕自动销毁，免残留 | Phase 5「容器免残留」 |
| `-e AEGIS_DD_URL` | 传递控制中心地址 | Phase 5 |
| `-e AEGIS_DD_TOKEN` | 传递 API 身份密钥 | Phase 5 |
| `-e AEGIS_PRODUCT_NAME` | 控制中心内自动归类的产品名 | Phase 5 |
| `-v reports:/output` | 宿主机历史数据目录映射 | Phase 5 |
| `--target` | 本次扫描最终目标 | Phase 5 |

### 3.3 观测控制台输出

> 对应 Phase 5 第 2 步。

启动后容器按顺序打印：

```
[cyan banner] AEGISFLOW 神盾流 · Ephemeral Scanner
[STEP] 阶段 1/3：资产探测 (Nmap)        ← 端口扫描进度
[STEP] 阶段 2/3：原理扫描 (Nuclei)       ← 漏洞验证进度（-stats 实时输出）
[STEP] 阶段 3/3：向控制中心上送报告       ← 推送通信状态
```

### 3.4 仅本地留存（不上送）

不回填 `AEGIS_DD_TOKEN` 即可，引擎会自动跳过上送：

```bash
aegisctl scan --target 192.168.1.10 -e AEGIS_DD_TOKEN=
# 报告只写到 ./reports/run_<timestamp>/
```

---

## 4. 报告产物

每次扫描在 `reports/run_YYYYMMDD_HHMMSS_<rand>/` 下生成：

| 文件 | 来源 | 说明 |
|------|------|------|
| `nmap_result.xml` | Nmap | 合并后的标准 XML（资产/端口/服务指纹） |
| `nmap_result_<tgt>.xml` | Nmap | 单目标 XML |
| `nuclei_result.jsonl` | Nuclei | 合并后的 JSON Lines（漏洞事件） |
| `nuclei_result_<tgt>.jsonl` | Nuclei | 单目标 JSONL |
| `SUMMARY.txt` | 引擎 | 本次运行摘要 |

即使容器被 `--rm` 销毁，这些文件仍持久化在宿主机。

---

## 5. CI/CD 集成示例

```yaml
# GitLab CI 片段
aegisflow-scan:
  stage: security
  image: docker:24
  services: [docker:24-dind]
  variables:
    AEGIS_DD_URL: "http://control-center.internal:8080"
    AEGIS_DD_TOKEN: "$AEGIS_DD_TOKEN"     # 在 CI 变量中配置
    AEGIS_PRODUCT_NAME: "$CI_PROJECT_PATH"
  script:
    - apk add --no-cache bash git
    - ./orchestrator/aegisctl.sh build
    - ./orchestrator/aegisctl.sh scan --target "$TARGET_HOST"
  artifacts:
    paths: [reports/]
    expire_in: 30 days
```

CI 场景注意：

- `scan` 默认带 `-it`（交互式），CI 中需改为非交互。可临时去掉 `-it`
  或用 `--no-rm` + 后续 `docker wait`。
- 用 `AEGIS_DD_TOKEN` 时确保 CI 变量为 Protected/Masked。

---

## 6. 常用参数清单

| 环境变量 | 默认值 | 说明 |
|----------|--------|------|
| `AEGIS_DD_URL` | — | 控制中心地址（留空则不上送） |
| `AEGIS_DD_TOKEN` | — | 上送身份密钥 |
| `AEGIS_PRODUCT_NAME` | `AegisFlow-Default-Product` | 控制中心产品归类名 |
| `AEGIS_NM_TIMEOUT` | `900` | Nmap 单主机超时（秒） |
| `AEGIS_NU_SEVERITY` | `low,medium,high,critical` | Nuclei 严重度过滤 |
| `AEGIS_IMAGE_NAME` | `aegisflow/scanner-engine` | 镜像名 |
| `AEGIS_IMAGE_TAG` | `latest` | 镜像 tag |
| `AEGIS_SCAN_PORT` | `8090` | 扫描 Web 控制台端口 |
| `AEGIS_SCAN_API_KEY` | （deploy 自动生成） | 扫描网关 API Key；留空则免鉴权 |
