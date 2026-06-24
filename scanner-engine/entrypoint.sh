#!/usr/bin/env bash
# =============================================================================
# AegisFlow 扫描引擎 — 容器入口流水线编排 (entrypoint.sh)
# =============================================================================
#   1) Nmap 资产探测 → nmap_result.xml
#   2) Nuclei 原理扫描 → nuclei_result.jsonl
#   3) 本地归档（reports/ + scan-gateway 报告看板）
# =============================================================================

set -u

LIB_DIR="/opt/aegisflow/lib"

# shellcheck source=lib/common.sh
source "${LIB_DIR}/common.sh"
# shellcheck source=lib/recon.sh
source "${LIB_DIR}/recon.sh"
# shellcheck source=lib/vuln.sh
source "${LIB_DIR}/vuln.sh"
# shellcheck source=lib/sync.sh
source "${LIB_DIR}/sync.sh"

main() {
    aegis_banner

    parse_args "$@"
    require_tools nmap nuclei

    log_info "引擎版本      : ${AEGIS_ENGINE_REV:-unknown}"
    log_info "目标列表      : ${AEGIS_TARGETS}"
    log_info "扫描任务 ID   : ${AEGIS_SCAN_ID:-<未关联>}"
    log_info "产品归类名    : ${AEGIS_PRODUCT_NAME:-AegisFlow-Default-Product}"
    log_info "Nmap 超时     : ${AEGIS_NM_TIMEOUT}s"
    log_info "Nuclei 严重度 : ${AEGIS_NU_SEVERITY}"

    init_run_dir
    stage_recon
    stage_vuln
    stage_sync

    log_step "========== 扫描流水线完成 =========="
    cat > "${AEGIS_RUN_DIR}/SUMMARY.txt" <<EOF
AegisFlow 扫描摘要
==================
扫描任务 ID  : ${AEGIS_SCAN_ID:-<未关联>}
运行目录     : ${AEGIS_RUN_DIR}
扫描目标     : ${AEGIS_TARGETS}
开始时间     : $(date '+%Y-%m-%d %H:%M:%S')
Nmap 报告    : $(ls "${AEGIS_RUN_DIR}"/nmap_result*.xml 2>/dev/null | tr '\n' ' ')
Nuclei 报告  : $(ls "${AEGIS_RUN_DIR}"/nuclei_result*.jsonl 2>/dev/null | tr '\n' ' ')
EOF
    log_info "运行摘要已写入: ${AEGIS_RUN_DIR}/SUMMARY.txt"
    log_info "容器即将退出。--rm 模式下本容器将自动销毁，数据已持久化到宿主机。"

    return 0
}

main "$@"
