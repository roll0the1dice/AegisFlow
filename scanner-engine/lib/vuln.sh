#!/usr/bin/env bash
# =============================================================================
# AegisFlow 扫描引擎 — 原理扫描阶段 (vuln.sh)
# =============================================================================
# 对应 TODO.txt Phase 3.2 第 2 步：
#   「自动调用 Nuclei 下载并更新最新的社区漏洞模板，对目标执行高精确度的
#    漏洞验证，生成 JSON 格式报告。」
#
# 产物（写入 AEGIS_RUN_DIR）：
#   nuclei_result.jsonl  — Nuclei JSON Lines 报告（每行一个漏洞事件）
# =============================================================================

# shellcheck source=common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

# -----------------------------------------------------------------------------
# 1) 更新社区模板（对应 Phase 3.2 第 2 步「下载并更新最新的社区漏洞模板」）
# -----------------------------------------------------------------------------
update_nuclei_templates() {
    require_tools nuclei
    log_step "[2a/3] 更新 Nuclei 社区漏洞模板 ..."
    # -update-templates 拉取最新官方模板到 NUCLEI_TEMPLATES_DIR
    # 失败不阻断（离线场景可复用镜像内置模板）
    if nuclei -update-templates -silent >/dev/null 2>&1; then
        log_info "Nuclei 模板已是最新。"
    else
        log_warn "Nuclei 模板更新失败（可能无外网），将使用镜像内置模板继续。"
    fi
}

# -----------------------------------------------------------------------------
# 2) 对目标执行漏洞验证
# 参数：$1 = 目标串
# -----------------------------------------------------------------------------
run_nuclei_on() {
    local target="$1"
    local safe
    safe="$(echo "$target" | tr -c '[:alnum:].-' '_')"
    local out="${AEGIS_RUN_DIR}/nuclei_result_${safe}.jsonl"

    log_step "[2b/3] 原理扫描 (Nuclei) ▸ target=${target} severity=${AEGIS_NU_SEVERITY}"

    # -jsonl         JSON Lines 输出
    # -severity      严重程度过滤（默认 low 及以上）
    # -rate-limit    限速，避免对生产资产造成压力
    # -bulk-size     并发模板数
    # -timeout       单请求超时
    # -stats         进度统计（对应 Phase 5「漏洞验证进度」）
    if ! nuclei \
            -target "$target" \
            -jsonl \
            -severity "$AEGIS_NU_SEVERITY" \
            -rate-limit 150 \
            -bulk-size 25 \
            -concurrency 25 \
            -timeout 10 \
            -stats -silent \
            -irr \
            -o "$out" >/dev/null 2>&1; then
        log_warn "Nuclei 对 ${target} 的扫描返回非零状态，保留已有报告。"
    fi

    if [[ -s "$out" ]]; then
        local count
        count="$(grep -c '' "$out")"
        log_info "Nuclei 完成 ▸ ${out}（${count} 条事件）"
    else
        log_info "Nuclei 对 ${target} 未发现符合严重度阈值的事件。"
        # 写入空占位文件，便于上送阶段统一处理
        : > "$out"
    fi
}

# -----------------------------------------------------------------------------
# 编排：更新模板 → 对全部目标执行漏洞验证 → 合并为 nuclei_result.jsonl
# -----------------------------------------------------------------------------
stage_vuln() {
    require_tools nuclei
    log_step "========== 阶段 2/3：原理扫描 (Nuclei) =========="

    update_nuclei_templates

    local target
    for target in $AEGIS_TARGETS; do
        run_nuclei_on "$target"
    done

    # 合并各目标结果为统一的 nuclei_result.jsonl
    local merged="${AEGIS_RUN_DIR}/nuclei_result.jsonl"
    local total=0
    if ls "${AEGIS_RUN_DIR}"/nuclei_result_*.jsonl >/dev/null 2>&1; then
        cat "${AEGIS_RUN_DIR}"/nuclei_result_*.jsonl > "$merged"
        total="$(wc -l < "$merged" | tr -d ' ')"
    elif [[ -f "$merged" ]]; then
        total="$(wc -l < "$merged" | tr -d ' ')"
    fi
    log_info "原理扫描阶段产出: ${merged}（共 ${total} 条漏洞事件）"
}
