#!/usr/bin/env bash
# =============================================================================
# AegisFlow 扫描引擎 — 自动同步/上送阶段 (sync.sh)
# =============================================================================
# 对应 TODO.txt Phase 3.2 第 3 步：
#   「检查环境变量中是否提供了身份密钥。如果提供，自动利用系统传输工具
#    （如 Curl）向控制中心的导入接口发送多份 POST 请求，将上述两份报告
#    作为表单文件传送上去；如果没有提供，则仅将报告保留在挂载的本地目录。」
#
# 上送目标：DefectDojo 的 Engagement 测试导入接口
#   POST /api/v2/import-scan/   (multipart/form-data)
# 控制中心收到后会自动解析 XML/JSON → 结构化漏洞条目（对应 Phase 6）
# =============================================================================

source "$(dirname "$0")/common.sh"

# -----------------------------------------------------------------------------
# 预检：是否配置了身份密钥与控制中心地址
# -----------------------------------------------------------------------------
can_upload() {
    if [[ -z "${AEGIS_DD_TOKEN}" ]]; then
        log_warn "未配置 AEGIS_DD_TOKEN，跳过上送 —— 报告仅保留在挂载目录。"
        return 1
    fi
    if [[ -z "${AEGIS_DD_URL}" ]]; then
        log_warn "未配置 AEGIS_DD_URL，跳过上送 —— 报告仅保留在挂载目录。"
        return 1
    fi
    return 0
}

# 等待控制中心就绪（最长 60s）
wait_for_control_center() {
    local url="${AEGIS_DD_URL%/}/login"
    log_step "等待控制中心就绪: ${url}"
    local i
    for ((i = 0; i < 60; i++)); do
        if curl -fsS -o /dev/null --max-time 5 "$url"; then
            log_info "控制中心已就绪。"
            return 0
        fi
        sleep 1
    done
    log_error "控制中心在 60s 内未就绪，放弃上送。"
    return 1
}

# -----------------------------------------------------------------------------
# 上送单份报告到控制中心
# 参数：
#   $1 = 报告文件路径
#   $2 = DefectDojo 扫描类型 (scan_type)
#   $3 = 测试标题
# -----------------------------------------------------------------------------
upload_report() {
    local file="$1"
    local scan_type="$2"
    local title="$3"

    if [[ ! -s "$file" ]]; then
        log_warn "报告为空或不存在，跳过: ${file}"
        return 0
    fi

    local base="${AEGIS_DD_URL%/}"
    local product="${AEGIS_PRODUCT_NAME:-AegisFlow-Default-Product}"
    local product_type="${AEGIS_PRODUCT_TYPE_NAME:-Research and Development}"
    local date_str
    date_str="$(date '+%Y-%m-%d')"
    local resp http_code

    log_step "[3/3] 上送报告 ▸ ${title} (${scan_type}) → ${base}"

    # DefectDojo v2 导入接口（multipart/form-data）
    # product_type_name：产品不存在时自动创建所需（auto_create_context=true）
    resp="$(curl -sS \
            --max-time 120 \
            -w "\n__HTTP_CODE__:%{http_code}" \
            -H "Authorization: Token ${AEGIS_DD_TOKEN}" \
            -F "scan_date=${date_str}" \
            -F "scan_type=${scan_type}" \
            -F "file=@${file}" \
            -F "product_name=${product}" \
            -F "product_type_name=${product_type}" \
            -F "engagement_name=AegisFlow-${date_str}" \
            -F "engagement_from_date=${date_str}" \
            -F "engagement_to_date=${date_str}" \
            -F "auto_create_context=true" \
            -F "test_title=${title}" \
            -F "close_old_findings=true" \
            -F "push_to_jira=false" \
            "${base}/api/v2/import-scan/")" || {
        log_error "上送失败: ${title}（网络错误）。报告仍保留: ${file}"
        return 1
    }

    http_code="${resp##*__HTTP_CODE__:}"
    resp="${resp%__HTTP_CODE__:*}"

    if [[ "$http_code" =~ ^2 ]]; then
        log_info "上送成功: ${title}"
        return 0
    fi

    log_error "上送失败: ${title}（HTTP ${http_code}）${resp:+ — ${resp}}"
    log_error "报告仍保留在挂载目录: ${file}"
    return 1
}

# -----------------------------------------------------------------------------
# 编排：检查 → 等待 → 依次上送 Nmap / Nuclei 报告
# -----------------------------------------------------------------------------
stage_sync() {
    log_step "========== 阶段 3/3：向控制中心上送报告 =========="

    if ! can_upload; then
        return 0
    fi

    wait_for_control_center || return 0

    local nmap_xml="${AEGIS_RUN_DIR}/nmap_result.xml"
    local nuclei_jsonl="${AEGIS_RUN_DIR}/nuclei_result.jsonl"

    # Nmap 报告 → DefectDojo "Nmap Scan" 扫描类型
    if [[ -f "$nmap_xml" ]]; then
        upload_report "$nmap_xml" "Nmap Scan" "AegisFlow-Nmap-$(basename "$AEGIS_RUN_DIR")"
    fi

    # Nuclei 报告 → DefectDojo "Nuclei Scan" 扫描类型
    if [[ -f "$nuclei_jsonl" ]]; then
        upload_report "$nuclei_jsonl" "Nuclei Scan" "AegisFlow-Nuclei-$(basename "$AEGIS_RUN_DIR")"
    fi

    log_info "上送阶段完成。控制中心将自动解析、去重、评级（见运营文档）。"
}
