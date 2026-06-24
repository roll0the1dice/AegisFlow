#!/usr/bin/env bash
# =============================================================================
# AegisFlow (神盾流) 全容器自动化版 —— 一键部署脚本
# =============================================================================
# 把"配置环境 → 启动控制中心 → 等待就绪 → 自动取 API Token 回填 →
#   构建扫描镜像" 整条链路串成一个命令，幂等可重跑。
#
# 用法：
#   ./deploy.sh                 完整一键部署（推荐）
#   ./deploy.sh --center-only   只起控制中心，不构建扫描镜像
#   ./deploy.sh --reset         警告：先清掉控制中心数据卷，全新部署
#   ./deploy.sh --help
#
# 依赖：bash 4+ / docker / docker compose / curl
# =============================================================================
set -euo pipefail

# ---------- 配置 -------------------------------------------------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$SCRIPT_DIR"
cd "$ROOT_DIR"

COMPOSE_FILE="$ROOT_DIR/docker-compose.yml"
ENV_FILE="$ROOT_DIR/.env"
ENV_EXAMPLE="$ROOT_DIR/.env.example"
SCANNER_DIR="$ROOT_DIR/scanner-engine"

# aegisctl 默认读取的镜像名（须与 orchestrator/aegisctl.sh 一致）
IMAGE_NAME="aegisflow/scanner-engine"
IMAGE_TAG="latest"

# compose project 名（与 docker-compose.yml 的 name: 一致），用于容器名前缀
COMPOSE_PROJECT="aegisflow"

# 颜色
C_R='\033[1;31m'; C_G='\033[1;32m'; C_Y='\033[1;33m'; C_C='\033[1;36m'; C_N='\033[0m'
say()  { printf "${C_G}✓${C_N} %s\n" "$*"; }
step() { printf "\n${C_C}▸ %s${C_N}\n" "$*"; }
warn() { printf "${C_Y}! %s${C_N}\n" "$*" >&2; }
die()  { printf "${C_R}✗ %s${C_N}\n" "$*" >&2; exit 1; }

# ---------- 选项解析 ---------------------------------------------------------
CENTER_ONLY=0
RESET=0
case "${1:-}" in
    --center-only) CENTER_ONLY=1 ;;
    --reset)       RESET=1 ;;
    --help|-h)
        sed -n '3,15p' "$0"; exit 0 ;;
    "") ;; # 默认完整部署
    *)  die "未知参数: $1（用 --help 查看用法）" ;;
esac

# ---------- 工具函数 ---------------------------------------------------------
# 读取 .env 中某变量（仅首次匹配），无则返回空
env_get() { grep -E "^${1}=" "$ENV_FILE" 2>/dev/null | head -1 | cut -d= -f2- || true; }
env_set() {
    local k="$1" v="$2"
    if grep -qE "^${k}=" "$ENV_FILE" 2>/dev/null; then
        __sed_inplace "s|^${k}=.*|${k}=${v}|" "$ENV_FILE"
    else
        echo "${k}=${v}" >> "$ENV_FILE"
    fi
}

gen_secret() { LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c "${1:-48}" || true; }

# sed -i 在不同平台（GNU/BSD/macOS）行为不一致，统一用备份文件方式兼容
__sed_inplace() { sed -i.bak "$1" "$2" && rm -f "${2}.bak"; }

# 动态取 compose 服务对应的容器名（project-service-1 格式）
# 用 -a 包含已停止的容器（initializer 建表后会 exit 0，默认 ps 不显示）
# 用法：container_of <service>
container_of() {
    docker compose -f "$COMPOSE_FILE" ps -aq "$1" 2>/dev/null \
        | head -1 \
        | xargs -r docker inspect --format='{{.Name}}' 2>/dev/null \
        | sed 's|^/||'
}

# =============================================================================
# 0. 预检
# =============================================================================
step "第 0 步：环境预检"
command -v docker >/dev/null 2>&1 || die "未找到 docker，请先安装 Docker Engine / Docker Desktop。"
docker compose version >/dev/null 2>&1 || die "未找到 docker compose 插件。"
command -v curl   >/dev/null 2>&1 || die "未找到 curl。"
docker info >/dev/null 2>&1      || die "docker 守护进程未运行或当前用户无权限。"
say "docker / docker compose / curl 就绪"

# 处理 --reset
if (( RESET )); then
    step "⚠ --reset：清除控制中心全部数据卷（漏洞历史/账号将丢失）"
    read -r -p "确认清除？输入 YES 继续: " ans
    [[ "$ans" == "YES" ]] || { say "已取消，退出。"; exit 0; }
    docker compose -f "$COMPOSE_FILE" down -v >/dev/null 2>&1 || true
    rm -f "$ENV_FILE"
    say "已清除旧环境。"
fi

# =============================================================================
# 1. 生成 .env（首次或补全强随机密钥）
# =============================================================================
step "第 1 步：准备 .env 配置"
if [[ ! -f "$ENV_FILE" ]]; then
    [[ -f "$ENV_EXAMPLE" ]] || die "缺少 $ENV_EXAMPLE，无法初始化。"
    cp "$ENV_EXAMPLE" "$ENV_FILE"
    say "从模板创建 .env"
fi

# 为未设置或仍为默认占位符的密钥生成强随机值
ensure_secret() {
    local key="$1" cur
    cur="$(env_get "$key")"
    if [[ -z "$cur" || "$cur" == *"change-me"* ]]; then
        local v; v="$(gen_secret 64)"
        env_set "$key" "$v"
        say "已为 $key 生成强随机值"
    fi
}
ensure_secret DD_SECRET_KEY
ensure_secret DD_CREDENTIAL_AES_256_KEY
ensure_secret DD_DATABASE_PASSWORD
ensure_secret AEGIS_SCAN_API_KEY

# 确保端口/账号有默认值
[[ -n "$(env_get DD_PORT)" ]]           || env_set DD_PORT 8080
[[ -n "$(env_get AEGIS_SCAN_PORT)" ]]   || env_set AEGIS_SCAN_PORT 8090
[[ -n "$(env_get AEGIS_BUILD_PROXY)" ]] || env_set AEGIS_BUILD_PROXY "http://127.0.0.1:2080"
[[ -n "$(env_get AEGIS_ALPINE_MIRROR)" ]] || env_set AEGIS_ALPINE_MIRROR 1
[[ -n "$(env_get DD_DATABASE_NAME)" ]]  || env_set DD_DATABASE_NAME defectdojo
[[ -n "$(env_get DD_DATABASE_USER)" ]]  || env_set DD_DATABASE_USER defectdojo
[[ -n "$(env_get DD_ADMIN_USER)" ]]     || env_set DD_ADMIN_USER admin
[[ -n "$(env_get DD_ADMIN_PASSWORD)" ]] || env_set DD_ADMIN_PASSWORD "Aegis-$(gen_secret 12)"

# 拼好 DD_DATABASE_URL 写入 .env（compose 各服务统一读取它）
# 协议用 postgresql://（官方默认）；主机名 postgres 是 compose 服务名
DB_PW="$(env_get DD_DATABASE_PASSWORD)"
DB_USR="$(env_get DD_DATABASE_USER)"
DB_NM="$(env_get DD_DATABASE_NAME)"
env_set DD_DATABASE_URL "postgresql://${DB_USR}:${DB_PW}@postgres:5432/${DB_NM}"
env_set DD_CELERY_BROKER_URL "redis://valkey:6379/0"
say ".env 配置就绪（管理员: $(env_get DD_ADMIN_USER) / 端口: $(env_get DD_PORT)）"

# =============================================================================
# 2. 启动控制中心
# =============================================================================
step "第 2 步：启动控制中心（DefectDojo 集群）与扫描网关"
docker compose -f "$COMPOSE_FILE" up -d --build
say "已下发启动指令，后台初始化中……（compose 会自动处理服务依赖）"

# =============================================================================
# 3. 等待 initializer 完成 + Web 就绪
# =============================================================================
step "第 3 步：等待控制中心就绪（首次约 1–3 分钟）"

# initializer 完成建表后会 exit 0（compose 依赖保证 uwsgi 在其之后才启动）
INIT_CTR="$(container_of initializer)"
say "等待数据库迁移 (initializer) 完成 ... ctr=${INIT_CTR:-<pending>}"
for i in $(seq 1 90); do
    INIT_CTR="$(container_of initializer)"
    if [[ -n "$INIT_CTR" ]]; then
        st="$(docker inspect --format='{{.State.Status}}' "$INIT_CTR" 2>/dev/null || echo missing)"
        if [[ "$st" == "exited" ]]; then
            rc="$(docker inspect --format='{{.State.ExitCode}}' "$INIT_CTR" 2>/dev/null || echo 1)"
            [[ "$rc" -eq 0 ]] && { say "数据库迁移完成"; break; }
            die "initializer 退出码 $rc，请查 docker compose logs initializer"
        fi
    fi
    sleep 3
    [[ $i -eq 90 ]] && die "initializer 90×3s 内未完成，请查 docker compose logs initializer。"
done

# 等 Web 可访问
PORT="$(env_get DD_PORT)"
BASE_URL="http://localhost:${PORT}"
say "等待 Web 服务就绪: ${BASE_URL} ..."
for i in $(seq 1 60); do
    if curl -fsS -o /dev/null --max-time 5 "${BASE_URL}/login" 2>/dev/null; then
        say "Web 服务已就绪"; break
    fi
    sleep 3
    [[ $i -eq 60 ]] && die "Web 60×3s 内未响应，请查 docker compose logs nginx"
done

# =============================================================================
# 4. 自动获取管理员 API Token 并回填 .env
# =============================================================================
step "第 4 步：自动获取管理员 API Token 并回填"
ADMIN_USER="$(env_get DD_ADMIN_USER)"
ADMIN_PW="$(env_get DD_ADMIN_PASSWORD)"

# DefectDojo 取 token 的途径：
#   (A) REST：POST /api/v2/api-token-auth/  （DefectDojo v2 正确端点）
#   (B) DB：查 authtoken_token 表（DRF authtoken，非 dojo_user）
#   (C) 若 REST 因密码不匹配失败（.env 曾被重建），用 Django shell 重置密码后重试
fetch_token() {
    local token=""
    # 途径 A：REST
    token="$(curl -fsS -X POST "${BASE_URL}/api/v2/api-token-auth/" \
        -H 'Content-Type: application/json' \
        -d "{\"username\":\"${ADMIN_USER}\",\"password\":\"${ADMIN_PW}\"}" 2>/dev/null \
        | sed -n 's/.*"token"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' || true)"
    if [[ -n "$token" ]]; then
        echo "REST:$token"; return 0
    fi
    # 途径 B：查 DB
    local pg_ctr
    pg_ctr="$(container_of postgres)"
    if [[ -n "$pg_ctr" ]]; then
        token="$(docker exec "$pg_ctr" \
            psql -U "$DB_USR" -d "$DB_NM" -tAc \
            "SELECT t.key FROM authtoken_token t JOIN auth_user u ON u.id=t.user_id WHERE u.username='${ADMIN_USER}';" 2>/dev/null \
            | tr -d '[:space:]' || true)"
        if [[ -n "$token" ]]; then
            echo "DB:$token"; return 0
        fi
    fi
    return 1
}

reset_admin_password() {
    local uwsgi_ctr
    uwsgi_ctr="$(container_of uwsgi)"
    [[ -z "$uwsgi_ctr" ]] && return 1
    warn "admin 密码可能不匹配，通过 Django shell 重置为 .env 中的值..."
    docker exec "$uwsgi_ctr" python manage.py shell -c \
        "from django.contrib.auth import get_user_model; u=get_user_model().objects.get(username='${ADMIN_USER}'); u.set_password('${ADMIN_PW}'); u.save()" \
        >/dev/null 2>&1
}

TOKEN=""
TOKEN_SRC=""
DID_RESET=0
for i in $(seq 1 20); do
    raw="$(fetch_token || true)"
    if [[ "$raw" == REST:* ]]; then
        TOKEN="${raw#REST:}"; TOKEN_SRC="REST"; break
    elif [[ "$raw" == DB:* ]]; then
        TOKEN="${raw#DB:}"; TOKEN_SRC="DB"; break
    fi
    # REST 与 DB 都拿不到：首次尝试重置密码后继续轮询
    if [[ "$DID_RESET" -eq 0 ]]; then
        DID_RESET=1
        reset_admin_password || true
    fi
    sleep 3
done

if [[ -n "$TOKEN" ]]; then
    env_set AEGIS_DD_URL "http://host.docker.internal:${PORT}"
    env_set AEGIS_DD_TOKEN "$TOKEN"
    say "已自动获取并回填 AEGIS_DD_TOKEN（来源: ${TOKEN_SRC}）"
    # scan-gateway 在 Token 回填前已启动，需重建以注入最新环境变量
    docker compose -f "$COMPOSE_FILE" up -d scan-gateway >/dev/null
    say "已重启扫描网关（加载最新 AEGIS_DD_TOKEN）"
else
    warn "自动获取 Token 失败。请手动登录 ${BASE_URL} → Profile → API Key，回填 .env 的 AEGIS_DD_TOKEN。"
fi

# =============================================================================
# 5. 构建扫描引擎镜像
# =============================================================================
if (( CENTER_ONLY )); then
    step "跳过扫描镜像构建（--center-only）"
else
    step "第 5 步：构建一次性扫描引擎镜像 ${IMAGE_NAME}:${IMAGE_TAG}"
    if docker image inspect "${IMAGE_NAME}:${IMAGE_TAG}" >/dev/null 2>&1; then
        say "镜像已存在，跳过（如需重建请先 docker rmi）"
    else
        say "正在构建扫描引擎镜像（Alpine 国内镜像 + 可选代理）..."
        if ! "${ROOT_DIR}/scripts/build-scanner.sh"; then
            warn "镜像构建失败。"
            warn "1) 确认 .env 中 AEGIS_BUILD_PROXY=http://127.0.0.1:2080 且代理已启动"
            warn "2) 或手动: ./scripts/build-scanner.sh"
            warn "3) Docker Hub: ./scripts/setup-docker-proxy.sh"
            exit 1
        fi
        say "镜像构建完成"
    fi
fi

# =============================================================================
# 6. 部署总结
# =============================================================================
step "部署完成 🎉"
cat <<EOF

  AegisFlow 控制中心
  ─────────────────────────────────────────
  Web 地址 : ${BASE_URL}
  管理员   : ${ADMIN_USER}
  密码     : ${ADMIN_PW}
  API Token: ${TOKEN:-(未自动获取，请手动回填)}
  Token 状态: $([[ -n "$TOKEN" ]] && echo '已回填 .env' || echo '⚠ 需手动回填 .env 的 AEGIS_DD_TOKEN')

  AegisFlow 扫描控制台（浏览器发起扫描）
  ─────────────────────────────────────────
  扫描页面 : http://localhost:$(env_get AEGIS_SCAN_PORT)
  API Key  : $(env_get AEGIS_SCAN_API_KEY)
  打开扫描页面 → 输入目标 → 启动扫描 → 点击「漏洞看板」查看结果

  下一步 —— 浏览器发起扫描（推荐）:
  ─────────────────────────────────────────
  打开 http://localhost:$(env_get AEGIS_SCAN_PORT) → 输入 API Key → 填写目标 → 启动扫描

  命令行扫描（CI/CD 可选）:
  ─────────────────────────────────────────
  ./orchestrator/aegisctl.sh scan --target <IP/网段/域名>

  常用运维命令:
  ─────────────────────────────────────────
  docker compose ps                查看控制中心状态
  docker compose logs -f           跟踪日志
  docker compose down              停止（保留数据）
  ./orchestrator/aegisctl.sh scan --target X   一键扫描（容器自动销毁）

EOF

if [[ -z "$TOKEN" ]]; then
    warn "记得登录 Web → Profile → API Key，把 Token 填入 .env 的 AEGIS_DD_TOKEN 后再扫描。"
fi
