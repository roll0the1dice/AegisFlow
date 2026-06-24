#!/usr/bin/env bash
# =============================================================================
# AegisFlow (神盾流) — 全容器自动化版  统一控制脚本 (aegisctl)
# =============================================================================
# 覆盖 TODO.txt 的 Phase 2 / Phase 3 / Phase 5：
#   aegisctl center  up | down | logs | status      管理常驻控制中心
#   aegisctl build                                   构建一次性扫描引擎镜像
#   aegisctl scan   --target <IP/网段/域名> [...]    一键启动扫描容器
#   aegisctl help                                    帮助
# =============================================================================

set -euo pipefail

# ---- 定位项目根目录 ---------------------------------------------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "$ROOT_DIR"

# ---- 默认值（可被 .env 覆盖）-----------------------------------------------
IMAGE_NAME="${AEGIS_IMAGE_NAME:-aegisflow/scanner-engine}"
IMAGE_TAG="${AEGIS_IMAGE_TAG:-latest}"
REPORTS_DIR="${ROOT_DIR}/reports"
ENV_FILE="${ROOT_DIR}/.env"
COMPOSE_FILE="${ROOT_DIR}/docker-compose.yml"

# 颜色
G='\033[1;32m'; Y='\033[1;33m'; R='\033[1;31m'; C='\033[1;36m'; N='\033[0m'
say()  { printf "${G}[aegisctl]${N} %s\n" "$*"; }
warn() { printf "${Y}[aegisctl]${N} %s\n" "$*" >&2; }
err()  { printf "${R}[aegisctl]${N} %s\n" "$*" >&2; }
hdr()  { printf "${C}[aegisctl]${N} %s\n" "$*"; }

# 加载 .env（若存在）
load_env() {
    if [[ -f "$ENV_FILE" ]]; then
        # shellcheck disable=SC1090
        set -a; source "$ENV_FILE"; set +a
    fi
}
load_env

# =============================================================================
# 子命令：center  ——  控制中心生命周期（Phase 2）
# =============================================================================
center_cmd() {
    local action="${1:-}"
    case "$action" in
        up)
            hdr "启动 AegisFlow 控制中心（DefectDojo 集群）与扫描网关..."
            docker compose -f "$COMPOSE_FILE" up -d
            say "控制中心启动中。初始化约需 1-3 分钟。"
            say "漏洞看板 : http://localhost:${DD_PORT:-8080}  账号: ${DD_ADMIN_USER:-admin}"
            say "扫描控制台: http://localhost:${AEGIS_SCAN_PORT:-8090}  （浏览器发起扫描，无需命令行）"
            say "查看初始化日志获取管理员随机密码: aegisctl center init-logs"
            ;;
        down)
            hdr "停止控制中心（保留数据卷）..."
            docker compose -f "$COMPOSE_FILE" down
            ;;
        purge)
            warn "将删除控制中心所有数据卷（漏洞历史、用户），不可恢复。"
            read -r -p "确认删除？输入 YES 继续: " ans
            [[ "$ans" == "YES" ]] || { say "已取消。"; exit 0; }
            docker compose -f "$COMPOSE_FILE" down -v
            say "已清除全部数据卷。"
            ;;
        logs)
            docker compose -f "$COMPOSE_FILE" logs -f --tail=100
            ;;
        status)
            docker compose -f "$COMPOSE_FILE" ps
            ;;
        init-logs)
            # 对应 Phase 2 第 3 步：监控引导日志获取管理员随机密码
            hdr "initializer 引导日志（查找 'Admin password' / 'password')："
            docker compose -f "$COMPOSE_FILE" logs --tail=120 initializer 2>&1
            ;;
        *)
            err "未知动作: $action。可用: up | down | purge | logs | status | init-logs"
            exit 1
            ;;
    esac
}

# =============================================================================
# 子命令：build  ——  构建扫描引擎镜像（Phase 3 第 3 步）
# =============================================================================
build_cmd() {
    hdr "构建一次性扫描引擎镜像 ${IMAGE_NAME}:${IMAGE_TAG} ..."
    "${ROOT_DIR}/scripts/build-scanner.sh"
    say "镜像构建完成: ${IMAGE_NAME}:${IMAGE_TAG}"
}

# =============================================================================
# 子命令：scan  ——  一键启动扫描容器（Phase 5）
# =============================================================================
scan_cmd() {
    # ---- 校验镜像是否已构建 ----
    if ! docker image inspect "${IMAGE_NAME}:${IMAGE_TAG}" >/dev/null 2>&1; then
        warn "扫描引擎镜像不存在，先执行构建..."
        build_cmd
    fi

    # ---- 解析本次扫描的目标 ----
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
                grep '^#' "$0" | sed 's/^# \{0,1\}//' | head -n 20
                return 0 ;;
            *)
                targets+=("$1"); shift ;;
        esac
    done

    if (( ${#targets[@]} == 0 )); then
        err "未提供扫描目标。用法: aegisctl scan --target <IP/网段/域名> [--target ...]"
        exit 2
    fi

    # ---- 确保历史数据目录存在（Phase 5 数据卷挂载） ----
    mkdir -p "$REPORTS_DIR"

    # ---- 组装环境变量（Phase 5 关键运行时参数） ----
    local env_args=(
        -e "AEGIS_DD_URL=${AEGIS_DD_URL:-}"
        -e "AEGIS_DD_TOKEN=${AEGIS_DD_TOKEN:-}"
        -e "AEGIS_PRODUCT_NAME=${AEGIS_PRODUCT_NAME:-AegisFlow-Default-Product}"
        -e "AEGIS_PRODUCT_TYPE_NAME=${AEGIS_PRODUCT_TYPE_NAME:-Research and Development}"
        -e "AEGIS_NM_TIMEOUT=${AEGIS_NM_TIMEOUT:-900}"
        -e "AEGIS_NU_SEVERITY=${AEGIS_NU_SEVERITY:-low,medium,high,critical}"
    )

    # ---- 组装 docker run 参数 ----
    # 对应 Phase 5 第 1 步「关键运行时参数配置」：
    #   --rm            容器运行完毕自动销毁（免残留）
    #   -e ...          传递控制中心地址 / API 密钥 / 产品名
    #   -v reports:/output  宿主机历史数据目录映射
    #   --add-host      Linux 下解析 host.docker.internal
    local rm_flag=(--rm)
    [[ "${NO_RM:-0}" == "1" ]] && rm_flag=()

    hdr "一键启动扫描容器（运行完毕自动销毁）..."
    say "镜像       : ${IMAGE_NAME}:${IMAGE_TAG}"
    say "目标       : ${targets[*]}"
    say "控制中心   : ${AEGIS_DD_URL:-<未配置，仅本地留存>}"
    say "历史数据卷 : ${REPORTS_DIR} → /output"

    # 把每个目标转换为容器入口的 --target 参数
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

# =============================================================================
# 入口
# =============================================================================
main() {
    local cmd="${1:-help}"
    shift || true
    case "$cmd" in
        center|cc)  center_cmd "$@" ;;
        build)      build_cmd "$@" ;;
        scan)       scan_cmd "$@" ;;
        help|--help|-h)
            sed -n '3,14p' "$0"
            ;;
        *)
            err "未知命令: $cmd"
            sed -n '3,14p' "$0"
            exit 1
            ;;
    esac
}

main "$@"
