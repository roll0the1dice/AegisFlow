#!/usr/bin/env bash
# =============================================================================
# AegisFlow 扫描引擎 — 容器入口流水线编排 (entrypoint.sh)
# =============================================================================
# 对应 TODO.txt Phase 3.2「编写流水线控制逻辑」：
#   该脚本读取启动时传入的环境变量（目标、控制中心地址、身份密钥），
#   依次执行三步：
#     1) Nmap 资产探测 → nmap_result.xml
#     2) Nuclei 原理扫描 → nuclei_result.jsonl
#     3) 视身份密钥情况上送 / 仅本地留存
#   全程结束。配合 docker run --rm 实现「运行完毕后自动销毁、零残留」。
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

    # 1. 解析目标参数与环境变量
    parse_args "$@"
    require_tools nmap nuclei curl

    log_info "目标列表      : ${AEGIS_TARGETS}"
    log_info "控制中心地址  : ${AEGIS_DD_URL:-<未配置，仅本地留存>}"
    log_info "身份密钥      : $([[ -n "${AEGIS_DD_TOKEN:-}" ]] && echo '已配置(隐藏)' || echo '<未配置>')"
    log_info "产品归类名    : ${AEGIS_PRODUCT_NAME:-AegisFlow-Default-Product}"
    log_info "Nmap 超时     : ${AEGIS_NM_TIMEOUT}s"
    log_info "Nuclei 严重度 : ${AEGIS_NU_SEVERITY}"

    # 2. 初始化本次运行归档目录
    init_run_dir

    # 3. 阶段 1/3 — 资产探测
    stage_recon

    # 4. 阶段 2/3 — 原理扫描
    stage_vuln

    # 5. 阶段 3/3 — 上送 / 本地留存
    stage_sync

    # 6. 收尾：生成运行摘要
    log_step "========== 扫描流水线完成 =========="
    cat > "${AEGIS_RUN_DIR}/SUMMARY.txt" <<EOF
AegisFlow 扫描摘要
==================
运行目录     : ${AEGIS_RUN_DIR}
扫描目标     : ${AEGIS_TARGETS}
开始时间     : $(date '+%Y-%m-%d %H:%M:%S')
控制中心     : ${AEGIS_DD_URL:-<未配置>}
Nmap 报告    : $(ls "${AEGIS_RUN_DIR}"/nmap_result*.xml 2>/dev/null | tr '\n' ' ')
Nuclei 报告  : $(ls "${AEGIS_RUN_DIR}"/nuclei_result*.jsonl 2>/dev/null | tr '\n' ' ')
EOF
    log_info "运行摘要已写入: ${AEGIS_RUN_DIR}/SUMMARY.txt"
    log_info "容器即将退出。--rm 模式下本容器将自动销毁，数据已持久化到宿主机。"

    return 0
}

main "$@"
