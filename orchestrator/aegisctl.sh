#!/usr/bin/env bash
# =============================================================================
# AegisFlow (神盾流) — 统一控制脚本 (aegisctl)
# =============================================================================
#   aegisctl gateway  up | down | purge | logs | status   管理 scan-gateway
#   aegisctl build                                       构建扫描引擎镜像
#   aegisctl scan   --target <IP/网段/域名> [...]        一键启动扫描容器
#   aegisctl help
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "$ROOT_DIR"

IMAGE_NAME="${AEGIS_IMAGE_NAME:-aegisflow/scanner-engine}"
IMAGE_TAG="${AEGIS_IMAGE_TAG:-latest}"
REPORTS_DIR="${ROOT_DIR}/reports"
ENV_FILE="${ROOT_DIR}/.env"
COMPOSE_FILE="${ROOT_DIR}/docker-compose.yml"

G='\033[1;32m'; Y='\033[1;33m'; R='\033[1;31m'; C='\033[1;36m'; N='\033[0m'
say()  { printf "${G}[aegisctl]${N} %s\n" "$*"; }
warn() { printf "${Y}[aegisctl]${N} %s\n" "$*" >&2; }
err()  { printf "${R}[aegisctl]${N} %s\n" "$*" >&2; }
hdr()  { printf "${C}[aegisctl]${N} %s\n" "$*"; }

load_env() {
    if [[ -f "$ENV_FILE" ]]; then
        # shellcheck disable=SC1090
        set -a; source "$ENV_FILE"; set +a
    fi
}
load_env

gateway_cmd() {
    local action="${1:-}"
    case "$action" in
        up)
            hdr "启动 scan-gateway..."
            docker compose -f "$COMPOSE_FILE" up -d scan-gateway
            say "扫描控制台: http://localhost:${AEGIS_SCAN_PORT:-8090}"
            ;;
        down)
            hdr "停止 scan-gateway（保留数据卷）..."
            docker compose -f "$COMPOSE_FILE" down
            ;;
        purge)
            warn "将删除 scan-gateway 数据卷（任务历史），reports/ 不受影响。"
            read -r -p "确认删除？输入 YES 继续: " ans
            [[ "$ans" == "YES" ]] || { say "已取消。"; exit 0; }
            docker compose -f "$COMPOSE_FILE" down -v
            say "已清除网关数据卷。"
            ;;
        logs)
            docker compose -f "$COMPOSE_FILE" logs -f --tail=100 scan-gateway
            ;;
        status)
            docker compose -f "$COMPOSE_FILE" ps
            ;;
        *)
            err "未知动作: $action。可用: up | down | purge | logs | status"
            exit 1
            ;;
    esac
}

# 兼容旧命令名
center_cmd() {
    warn "aegisctl center 已弃用，请使用 aegisctl gateway"
    gateway_cmd "$@"
}

build_cmd() {
    hdr "构建扫描引擎镜像 ${IMAGE_NAME}:${IMAGE_TAG} ..."
    "${ROOT_DIR}/scripts/build-scanner.sh"
    say "镜像构建完成: ${IMAGE_NAME}:${IMAGE_TAG}"
}

scan_cmd() {
    if ! docker image inspect "${IMAGE_NAME}:${IMAGE_TAG}" >/dev/null 2>&1; then
        warn "扫描引擎镜像不存在，先执行构建..."
        build_cmd
    fi

    local targets=()
    local extra_env=()
    while [[ $# -gt 0 ]]; do
        case "$1" in
            --target|-t)
                targets+=("$2"); shift 2 ;;
            --target=*)
                targets+=("${1#*=}"); shift ;;
            --env|-e)
                extra_env+=(-e "$2"); shift 2 ;;
            --no-rm)
                NO_RM=1; shift ;;
            -h|--help)
                grep '^#' "$0" | sed 's/^# \{0,1\}//' | head -n 18
                return 0 ;;
            *)
                targets+=("$1"); shift ;;
        esac
    done

    if (( ${#targets[@]} == 0 )); then
        err "未提供扫描目标。用法: aegisctl scan --target <IP/网段/域名>"
        exit 2
    fi

    mkdir -p "$REPORTS_DIR"

    local env_args=(
        -e "AEGIS_PRODUCT_NAME=${AEGIS_PRODUCT_NAME:-AegisFlow-Default-Product}"
        -e "AEGIS_NM_TIMEOUT=${AEGIS_NM_TIMEOUT:-900}"
        -e "AEGIS_NU_SEVERITY=${AEGIS_NU_SEVERITY:-low,medium,high,critical}"
    )

    local rm_flag=(--rm)
    [[ "${NO_RM:-0}" == "1" ]] && rm_flag=()

    hdr "启动扫描容器（运行完毕自动销毁）..."
    say "镜像       : ${IMAGE_NAME}:${IMAGE_TAG}"
    say "目标       : ${targets[*]}"
    say "报告目录   : ${REPORTS_DIR} → /output"
    say "查看报告   : http://localhost:${AEGIS_SCAN_PORT:-8090}"

    local entry_args=()
    local t
    for t in "${targets[@]}"; do
        entry_args+=(--target "$t")
    done

    docker run --init -it "${rm_flag[@]}" \
        --add-host=host.docker.internal:host-gateway \
        "${env_args[@]}" "${extra_env[@]}" \
        -v "${REPORTS_DIR}:/output" \
        "${IMAGE_NAME}:${IMAGE_TAG}" \
        "${entry_args[@]}"
}

main() {
    local cmd="${1:-help}"
    shift || true
    case "$cmd" in
        gateway|gw) gateway_cmd "$@" ;;
        center|cc)  center_cmd "$@" ;;
        build)      build_cmd "$@" ;;
        scan)       scan_cmd "$@" ;;
        help|--help|-h)
            sed -n '3,12p' "$0"
            ;;
        *)
            err "未知命令: $cmd"
            sed -n '3,12p' "$0"
            exit 1
            ;;
    esac
}

main "$@"
