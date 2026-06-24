# =============================================================================
# AegisFlow 扫描引擎 (Ephemeral Scanner) — 容器构建蓝图
# 构建: Linux/macOS scripts/build-scanner.sh | Windows scripts/build-scanner.ps1
# =============================================================================

FROM alpine:3.20

ARG AEGIS_ENGINE_REV=3

LABEL org.opencontainers.image.title="AegisFlow Scanner Engine"
LABEL org.opencontainers.image.description="Ephemeral Nmap + Nuclei scanning pipeline for AegisFlow"
LABEL org.opencontainers.image.licenses="MIT"

ARG USE_ALPINE_MIRROR=1
ARG HTTP_PROXY
ARG HTTPS_PROXY
ARG NO_PROXY

# ---- 基础包（构建使用 host 网络 + 可选代理） ----
RUN set -eux; \
    export HTTP_PROXY="${HTTP_PROXY:-}" HTTPS_PROXY="${HTTPS_PROXY:-}" \
           http_proxy="${HTTP_PROXY:-}" https_proxy="${HTTPS_PROXY:-}" \
           NO_PROXY="${NO_PROXY:-}"; \
    install_pkgs() { \
      apk update; \
      apk add --no-cache \
        nmap nmap-scripts ca-certificates openssl curl bind-tools \
        bash coreutils tini unzip; \
      update-ca-certificates; \
    }; \
    if [ "$USE_ALPINE_MIRROR" = "1" ]; then \
      for base in \
        "http://mirrors.tuna.tsinghua.edu.cn/alpine/v3.20" \
        "http://mirrors.aliyun.com/alpine/v3.20" \
        "http://mirrors.ustc.edu.cn/alpine/v3.20" \
        "https://dl-cdn.alpinelinux.org/alpine/v3.20"; do \
        printf '%s/main\n%s/community\n' "$base" "$base" > /etc/apk/repositories; \
        echo "[build] apk try: $base (proxy=${HTTP_PROXY:-none})"; \
        install_pkgs && exit 0; \
      done; \
      echo "[build] all apk sources failed"; exit 1; \
    else \
      install_pkgs; \
    fi

# ---- Nuclei（GitHub，走构建代理） ----
ARG NUCLEI_VERSION=latest
ENV NUCLEI_VERSION=${NUCLEI_VERSION} \
    HTTP_PROXY=${HTTP_PROXY} \
    HTTPS_PROXY=${HTTPS_PROXY} \
    NO_PROXY=${NO_PROXY}

RUN set -eux; \
    ARCH="$(uname -m)"; \
    case "$ARCH" in \
      x86_64)  NUCLEI_ARCH="linux_amd64" ;; \
      aarch64) NUCLEI_ARCH="linux_arm64" ;; \
      *) echo "unsupported arch: $ARCH"; exit 1 ;; \
    esac; \
    echo "[build] nuclei ($NUCLEI_ARCH) proxy=${HTTP_PROXY:-none}"; \
    if [ "$NUCLEI_VERSION" = "latest" ]; then \
      TAG="$(curl -fsSL https://api.github.com/repos/projectdiscovery/nuclei/releases/latest \
            | grep '"tag_name"' | head -1 | sed 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/')"; \
      VER="${TAG#v}"; \
    else \
      TAG="v${NUCLEI_VERSION}"; VER="${NUCLEI_VERSION}"; \
    fi; \
    URL="https://github.com/projectdiscovery/nuclei/releases/download/${TAG}/nuclei_${VER}_${NUCLEI_ARCH}.zip"; \
    echo "[build] download $URL"; \
    curl -fsSL "$URL" -o /tmp/nuclei.zip; \
    unzip -o /tmp/nuclei.zip -d /tmp/nuclei; \
    mv /tmp/nuclei/nuclei /usr/local/bin/nuclei; \
    chmod +x /usr/local/bin/nuclei; \
    rm -rf /tmp/nuclei /tmp/nuclei.zip; \
    nuclei --version

# 运行时清除代理
ENV HTTP_PROXY= HTTPS_PROXY= http_proxy= https_proxy=

RUN mkdir -p /output /root/nuclei-templates
VOLUME ["/output"]
ENV AEGIS_OUTPUT_DIR=/output \
    NUCLEI_TEMPLATES_DIR=/root/nuclei-templates \
    AEGIS_ENGINE_REV=${AEGIS_ENGINE_REV}

COPY lib/        /opt/aegisflow/lib/
COPY entrypoint.sh /opt/aegisflow/entrypoint.sh
RUN chmod +x /opt/aegisflow/entrypoint.sh /opt/aegisflow/lib/*.sh

WORKDIR /opt/aegisflow
ENTRYPOINT ["/sbin/tini", "--", "/opt/aegisflow/entrypoint.sh"]
CMD ["--help"]
