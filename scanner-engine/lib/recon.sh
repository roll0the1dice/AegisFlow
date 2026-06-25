#!/usr/bin/env bash
# =============================================================================
# AegisFlow 扫描引擎 — 资产探测阶段 (recon.sh)
# =============================================================================
# 对应 TODO.txt Phase 3.2 第 1 步：
#   「自动调用 Nmap 对目标执行端口探测和服务版本提取，生成标准 XML 报告。」
#
# 产物（写入 AEGIS_RUN_DIR）：
#   nmap_result.xml   — Nmap 标准 XML 报告（机器可读）
#   nmap_result.gnmap — grep 友好格式（便于人工抽查）
# =============================================================================

# shellcheck source=common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

# -----------------------------------------------------------------------------
# 对单个目标执行 Nmap 端口探测 + 服务版本识别
# 参数：$1 = 目标串（IP / 网段 / 域名）
# -----------------------------------------------------------------------------
run_nmap_on() {
    local target="$1"
    local safe
    # 目标串归一化为文件名安全形式
    safe="$(echo "$target" | tr -c '[:alnum:].-' '_')"

    local out_xml="${AEGIS_RUN_DIR}/nmap_result_${safe}.xml"
    local out_gnmap="${AEGIS_RUN_DIR}/nmap_result_${safe}.gnmap"

    log_step "[1/3] 资产探测 (Nmap) ▸ target=${target}"

    # -sV          服务版本识别（指纹）
    # -O           操作系统猜测（需特权；容器以 --cap-add 运行时可启用，失败不阻断）
    # -T4          时序模板（偏激进，平衡速度与准确）
    # --top-ports  默认扫 Top-1000 端口，避免全端口拖慢
    # -oX/-oG      同时输出 XML 与 grepable
    # --reason     在报告中给出端口判活依据
    # 失败码 1 通常只是「目标无开放端口 / 主机不可达」，不阻断流水线
    if ! nmap \
            -sV -T4 \
            --top-ports 1000 \
            --reason \
            --max-rtt-timeout 600ms \
            --host-timeout "${AEGIS_NM_TIMEOUT}s" \
            -oX "$out_xml" \
            -oG "$out_gnmap" \
            "$target" >/dev/null 2>&1; then
        log_warn "Nmap 对 ${target} 的扫描返回非零状态（可能主机不可达），保留已有报告。"
    fi

    if [[ -s "$out_xml" ]]; then
        log_info "Nmap 完成 ▸ ${out_xml}"
    else
        log_warn "Nmap 未生成有效报告: ${out_xml}"
    fi
}

# -----------------------------------------------------------------------------
# 编排：对全部目标执行探测，并合并为总报告 nmap_result.xml
# -----------------------------------------------------------------------------
stage_recon() {
    require_tools nmap
    log_step "========== 阶段 1/3：资产探测 (Nmap) =========="

    local target
    for target in $AEGIS_TARGETS; do
        run_nmap_on "$target"
    done

    # 合并所有目标的 XML 为统一的 nmap_result.xml（如只有一个则直接拷贝）
    local merged="${AEGIS_RUN_DIR}/nmap_result.xml"
    if ls "${AEGIS_RUN_DIR}"/nmap_result_*.xml >/dev/null 2>&1; then
        # 用 xml_starlet 合并最规范，但为减少依赖，这里用简易拼接：
        # 找到第一个 <?xml ...?> 头，之后追加其余 <host> 段（适用于 nmap 的多 host 合并）
        local first
        first="$(ls "${AEGIS_RUN_DIR}"/nmap_result_*.xml | head -n1)"
        if [[ "$(ls "${AEGIS_RUN_DIR}"/nmap_result_*.xml | wc -l)" -eq 1 ]]; then
            cp "$first" "$merged"
        else
            {
                head -n1 "$first"
                echo "<nmaprun scanner=\"aegisflow-merged\">"
                for f in "${AEGIS_RUN_DIR}"/nmap_result_*.xml; do
                    # 抽取每个文件的 <host>...</host> 段
                    sed -n '/<host /,/<\/host>/p' "$f"
                done
                echo "</nmaprun>"
            } > "$merged"
        fi
    fi

    log_info "资产探测阶段产出: ${merged}（含 $(
        grep -c '<host ' "$merged" 2>/dev/null || echo 0
    ) 个 host 记录）"
}
