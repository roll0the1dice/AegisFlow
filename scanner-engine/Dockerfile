# =============================================================================
# AegisFlow 扫描引擎 (Ephemeral Scanner) — 容器构建蓝图
# =============================================================================
# 对应 TODO.txt Phase 3.1：编写容器构建蓝图
#   - 轻量级 Linux 基础镜像（alpine）
#   - 安装基础网络组件 / 证书服务 / 端口扫描器 Nmap
#   - 自动获取最新稳定版 Nuclei 二进制并装入全局路径
#   - 配置全局共享数据卷挂载点 /output（与宿主机 reports/ 映射）
# =============================================================================

FROM alpine:3.20

LABEL org.opencontainers.image.title="AegisFlow Scanner Engine"
LABEL org.opencontainers.image.description="Ephemeral Nmap + Nuclei scanning pipeline for AegisFlow"
LABEL org.opencontainers.image.licenses="MIT"

# ---- 基础网络组件 / 证书服务 / Nmap + 上送依赖 -----------------------------
# nmap        -> 资产探测、端口分析、指纹识别 (Phase 3.1)
# ca-certificates / openssl -> HTTPS 上送报告所需的根证书与 TLS
# curl        -> 向控制中心导入接口发送 multipart POST (Phase 3.2 第 3 步)
# bind-tools  -> host/dig，便于在容器内解析 host.docker.internal
RUN apk add --no-cache \
        nmap \
        nmap-scripts \
        ca-certificates \
        openssl \
        curl \
        bind-tools \
        bash \
        coreutils \
        tini \
    && update-ca-certificates

# ---- 获取最新稳定版 Nuclei 并装入全局路径 ----------------------------------
# 对应 Phase 3.1：从官方获取最新稳定版漏洞检测引擎二进制
ARG NUCLEI_VERSION=latest
ENV NUCLEI_VERSION=${NUCLEI_VERSION}

# Nuclei v3.8+ 发布包命名改为 nuclei_<ver>_linux_amd64.zip（旧版为 nuclei_linux-amd64.zip）
RUN ARCH="$(uname -m)" \
    && case "$ARCH" in \
        x86_64)  NUCLEI_ARCH="linux_amd64"   ;; \
        aarch64) NUCLEI_ARCH="linux_arm64"   ;; \
        *) echo "unsupported arch: $ARCH"; exit 1 ;; \
    esac \
    && echo "[build] resolving nuclei ($NUCLEI_ARCH) version=$NUCLEI_VERSION ..." \
    && if [ "$NUCLEI_VERSION" = "latest" ]; then \
         TAG="$(curl -fsSL https://api.github.com/repos/projectdiscovery/nuclei/releases/latest \
               | grep '"tag_name"' | head -1 | sed 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/')" \
         && VER="${TAG#v}"; \
       else \
         TAG="v${NUCLEI_VERSION}"; VER="${NUCLEI_VERSION}"; \
       fi \
    && DOWNLOAD_URL="https://github.com/projectdiscovery/nuclei/releases/download/${TAG}/nuclei_${VER}_${NUCLEI_ARCH}.zip" \
    && echo "[build] downloading $DOWNLOAD_URL" \
    && curl -fsSL "$DOWNLOAD_URL" -o /tmp/nuclei.zip \
    && apk add --no-cache --virtual .deps unzip \
    && unzip -o /tmp/nuclei.zip -d /tmp/nuclei \
    && mv /tmp/nuclei/nuclei /usr/local/bin/nuclei \
    && chmod +x /usr/local/bin/nuclei \
    && rm -rf /tmp/nuclei /tmp/nuclei.zip \
    && apk del .deps \
    && nuclei --version

# ---- 全局共享数据卷挂载点 --------------------------------------------------
# 对应 Phase 3.1：配置一个全局共享的数据卷挂载点，扫描结果实时同步到宿主机。
# 启动时通过 -v $(pwd)/reports:/output 映射到宿主机历史数据目录。
RUN mkdir -p /output /root/nuclei-templates
VOLUME ["/output"]
ENV AEGIS_OUTPUT_DIR=/output \
    NUCLEI_TEMPLATES_DIR=/root/nuclei-templates

# ---- 流水线控制脚本 --------------------------------------------------------
# 对应 Phase 3.2：设计容器启动时默认执行的控制脚本
COPY lib/        /opt/aegisflow/lib/
COPY entrypoint.sh /opt/aegisflow/entrypoint.sh
RUN chmod +x /opt/aegisflow/entrypoint.sh /opt/aegisflow/lib/*.sh

WORKDIR /opt/aegisflow
ENTRYPOINT ["/sbin/tini", "--", "/opt/aegisflow/entrypoint.sh"]
# CMD 的第一个位置参数即本次扫描目标（IP/网段/域名）
CMD ["--help"]
