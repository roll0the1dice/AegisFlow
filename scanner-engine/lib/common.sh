#!/usr/bin/env bash
# =============================================================================
# AegisFlow 扫描引擎 — 公共函数库 (common.sh)
# =============================================================================
# 提供横幅打印、彩色日志、目标参数解析与全局变量初始化。
# 被 entrypoint.sh 与各阶段脚本 source 引入。
# =============================================================================

set -o pipefail

# 默认输出目录（Dockerfile 中声明，可被环境变量覆盖）
: "${AEGIS_OUTPUT_DIR:=/output}"

# 归一化并导出报告输出目录（容器内为 VOLUME 挂载点；忽略只读环境下的创建失败）
export AEGIS_OUTPUT_DIR
mkdir -p "$AEGIS_OUTPUT_DIR" 2>/dev/null || true

# -----------------------------------------------------------------------------
# 横幅打印（对应 TODO Phase 5 第 2 步「扫描器首先会打印带有系统名称的横幅」）
# -----------------------------------------------------------------------------
aegis_banner() {
    cat <<'EOF'

    ╔══════════════════════════════════════════════════════════════╗
    ║                    A E G I S F L O W                          ║
    ║                      神 盾 流  · Ephemeral Scanner            ║
    ║          Nmap 资产探测  +  Nuclei 原理扫描  · 全容器化         ║
    ╚══════════════════════════════════════════════════════════════╝

EOF
}

# -----------------------------------------------------------------------------
# 彩色日志（时间戳 + 级别 + 级别染色）
# -----------------------------------------------------------------------------
_log() {
    local level="$1"; shift
    local color reset
    reset='\033[0m'
    case "$level" in
        INFO)  color='\033[1;32m' ;; # 绿
        WARN)  color='\033[1;33m' ;; # 黄
        ERROR) color='\033[1;31m' ;; # 红
        STEP)  color='\033[1;36m' ;; # 青
        *)     color='\033[1;37m' ;;
    esac
    printf "${color}[%s] [%-5s]%s %s\n" \
        "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$level" "$reset" "$*"
}

log_info()  { _log INFO  "$@"; }
log_warn()  { _log WARN  "$@"; }
log_error() { _log ERROR "$@" >&2; }
log_step()  { _log STEP  "$@"; }

# -----------------------------------------------------------------------------
# 目标参数与环境变量解析
# -----------------------------------------------------------------------------
# 全局变量（供各阶段脚本读取）：
#   AEGIS_TARGETS        — 待扫描目标（空格分隔，可多目标）
#   AEGIS_DD_URL         — 控制中心地址
#   AEGIS_DD_TOKEN       — 上送用的身份密钥
#   AEGIS_PRODUCT_NAME   — 控制中心内自动归类的产品名
#   AEGIS_NM_TIMEOUT     — Nmap 单主机超时（秒）
#   AEGIS_NU_SEVERITY    — Nuclei 严重程度过滤（critical,high,medium,low,info）
parse_args() {
    AEGIS_TARGETS=""
    while [[ $# -gt 0 ]]; do
        case "$1" in
            --target|-t)
                AEGIS_TARGETS="$AEGIS_TARGETS $2"
                shift 2
                ;;
            --targets=*)
                AEGIS_TARGETS="$AEGIS_TARGETS ${1#*=}"
                shift
                ;;
            --help|-h)
                cat <<EOF
AegisFlow Scanner Engine

Usage: docker run --rm \\
  -e AEGIS_DD_URL=http://host.docker.internal:8080 \\
  -e AEGIS_DD_TOKEN=<api-key> \\
  -e AEGIS_PRODUCT_NAME=<product-name> \\
  -v "\$(pwd)/reports:/output" \\
  aegisflow/scanner-engine \\
  --target 192.168.1.0/24 --target example.com

Environment variables:
  AEGIS_DD_URL         Control-center base URL       (required if token set)
  AEGIS_DD_TOKEN       API token for upload          (optional)
  AEGIS_PRODUCT_NAME   Product grouping in dashboard (optional)
  AEGIS_NM_TIMEOUT     Per-host Nmap timeout (s)     (default: 900)
  AEGIS_NU_SEVERITY    Nuclei severity filter        (default: low,medium,high,critical)
EOF
                exit 0
                ;;
            *)
                # 裸参数视为目标（兼容 docker run ... <target> 写法）
                AEGIS_TARGETS="$AEGIS_TARGETS $1"
                shift
                ;;
        esac
    done

    # 去重并压缩空白
    AEGIS_TARGETS="$(echo "$AEGIS_TARGETS" | xargs)"
    if [[ -z "$AEGIS_TARGETS" ]]; then
        log_error "未提供任何扫描目标。使用 --help 查看用法。"
        exit 2
    fi

    # 默认值
    : "${AEGIS_NM_TIMEOUT:=900}"
    : "${AEGIS_NU_SEVERITY:=low,medium,high,critical}"
    export AEGIS_TARGETS AEGIS_NM_TIMEOUT AEGIS_NU_SEVERITY
    export AEGIS_DD_URL AEGIS_DD_TOKEN AEGIS_PRODUCT_NAME
}

# -----------------------------------------------------------------------------
# 生成带时间戳的运行 ID，用于本次扫描所有产物归档目录
# -----------------------------------------------------------------------------
init_run_dir() {
    local run_id
    run_id="run_$(date '+%Y%m%d_%H%M%S')_$(openssl rand -hex 3)"
    export AEGIS_RUN_DIR="${AEGIS_OUTPUT_DIR}/${run_id}"
    if ! mkdir -p "$AEGIS_RUN_DIR" 2>/dev/null; then
        log_error "无法创建运行目录 $AEGIS_RUN_DIR（数据卷未挂载或只读）。"
        exit 13
    fi
    log_info "本次运行归档目录: $AEGIS_RUN_DIR"
}

# -----------------------------------------------------------------------------
# 校验依赖工具是否存在
# -----------------------------------------------------------------------------
require_tools() {
    local missing=()
    for t in "$@"; do
        command -v "$t" >/dev/null 2>&1 || missing+=("$t")
    done
    if (( ${#missing[@]} )); then
        log_error "缺少必需工具: ${missing[*]}"
        exit 127
    fi
}
