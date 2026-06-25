#!/usr/bin/env bash
# =============================================================================
# AegisFlow (神盾流) —— 一键部署脚本
# =============================================================================
# 启动 scan-gateway（8090）并构建一次性扫描引擎镜像。
#
# 用法：
#   ./deploy.sh           一键部署（推荐）
#   ./deploy.sh --rebuild-scanner  强制重建扫描镜像（代码更新后必跑）
#   ./deploy.sh --reset   清除 scan-gateway 数据卷后重新部署
#   ./deploy.sh --help
#
# 依赖：bash 4+ / docker / docker compose
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$SCRIPT_DIR"
cd "$ROOT_DIR"

COMPOSE_FILE="$ROOT_DIR/docker-compose.yml"
ENV_FILE="$ROOT_DIR/.env"
ENV_EXAMPLE="$ROOT_DIR/.env.example"

IMAGE_NAME="aegisflow/scanner-engine"
IMAGE_TAG="latest"

C_R='\033[1;31m'; C_G='\033[1;32m'; C_C='\033[1;36m'; C_Y='\033[1;33m'; C_N='\033[0m'
say()  { printf "${C_G}✓${C_N} %s\n" "$*"; }
step() { printf "\n${C_C}▸ %s${C_N}\n" "$*"; }
warn() { printf "${C_Y}! %s${C_N}\n" "$*" >&2; }
die()  { printf "${C_R}✗ %s${C_N}\n" "$*" >&2; exit 1; }

RESET=0
REBUILD_SCANNER=0
case "${1:-}" in
    --reset) RESET=1 ;;
    --rebuild-scanner) REBUILD_SCANNER=1 ;;
    --help|-h)
        sed -n '3,14p' "$0"; exit 0 ;;
    "") ;;
    *) die "未知参数: $1（用 --help 查看用法）" ;;
esac

env_get() { grep -E "^${1}=" "$ENV_FILE" 2>/dev/null | head -1 | cut -d= -f2- || true; }
env_set() {
    local k="$1" v="$2"
    if grep -qE "^${k}=" "$ENV_FILE" 2>/dev/null; then
        sed -i.bak "s|^${k}=.*|${k}=${v}|" "$ENV_FILE" && rm -f "${ENV_FILE}.bak"
    else
        echo "${k}=${v}" >> "$ENV_FILE"
    fi
}

gen_secret() { LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c "${1:-48}" || true; }

step "第 0 步：环境预检"
command -v docker >/dev/null 2>&1 || die "未找到 docker"
docker compose version >/dev/null 2>&1 || die "未找到 docker compose"
docker info >/dev/null 2>&1 || die "docker 守护进程未运行"
say "docker / docker compose 就绪"

if (( RESET )); then
    step "⚠ --reset：清除 scan-gateway 数据卷（任务历史将丢失，reports/ 保留）"
    read -r -p "确认清除？输入 YES 继续: " ans
    [[ "$ans" == "YES" ]] || { say "已取消"; exit 0; }
    docker compose -f "$COMPOSE_FILE" down -v >/dev/null 2>&1 || true
    say "已清除网关数据卷"
fi

step "第 1 步：准备 .env"
if [[ ! -f "$ENV_FILE" ]]; then
    [[ -f "$ENV_EXAMPLE" ]] || die "缺少 $ENV_EXAMPLE"
    cp "$ENV_EXAMPLE" "$ENV_FILE"
    say "从模板创建 .env"
fi

ensure_secret() {
    local key="$1" cur
    cur="$(env_get "$key")"
    if [[ -z "$cur" ]]; then
        env_set "$key" "$(gen_secret 48)"
        say "已为 $key 生成随机值"
    fi
}
ensure_secret AEGIS_SCAN_API_KEY

[[ -n "$(env_get AEGIS_SCAN_PORT)" ]] || env_set AEGIS_SCAN_PORT 8090
[[ -n "$(env_get REPORTS_DIR)" ]] || env_set REPORTS_DIR /reports
[[ -n "$(env_get AEGIS_BUILD_PROXY)" ]] || env_set AEGIS_BUILD_PROXY "http://127.0.0.1:2080"
[[ -n "$(env_get AEGIS_ALPINE_MIRROR)" ]] || env_set AEGIS_ALPINE_MIRROR 1
say ".env 就绪（扫描控制台端口: $(env_get AEGIS_SCAN_PORT)）"

step "第 2 步：构建并启动 scan-gateway（含 React 前端，Docker 内使用国内镜像）"
docker compose -f "$COMPOSE_FILE" up -d --build scan-gateway
say "scan-gateway 已启动"

step "第 3 步：构建扫描引擎镜像"
IMAGE_NAME="$(env_get AEGIS_IMAGE_NAME)"; IMAGE_NAME="${IMAGE_NAME:-aegisflow/scanner-engine}"
IMAGE_TAG="$(env_get AEGIS_IMAGE_TAG)"; IMAGE_TAG="${IMAGE_TAG:-latest}"
if docker image inspect "${IMAGE_NAME}:${IMAGE_TAG}" >/dev/null 2>&1 && (( ! REBUILD_SCANNER )); then
    say "镜像 ${IMAGE_NAME}:${IMAGE_TAG} 已存在，跳过（代码更新后请 ./deploy.sh --rebuild-scanner）"
else
    "${ROOT_DIR}/scripts/build-scanner.sh" || die "扫描镜像构建失败"
    say "镜像构建完成"
fi

step "部署完成 🎉"
cat <<EOF

  AegisFlow 扫描控制台
  ─────────────────────────────────────────
  地址     : http://localhost:$(env_get AEGIS_SCAN_PORT)
  API Key  : $(env_get AEGIS_SCAN_API_KEY)
  报告目录 : ./reports

  使用步骤:
  ─────────────────────────────────────────
  1. 打开扫描控制台，输入 API Key（若启用）
  2. 填写扫描目标 → 启动扫描
  3. 任务完成后点击「查看报告」

  命令行扫描（可选）:
  ─────────────────────────────────────────
  ./orchestrator/aegisctl.sh scan --target <IP/网段/域名>

  运维:
  ─────────────────────────────────────────
  docker compose ps
  docker compose logs -f scan-gateway
  docker compose down

EOF
