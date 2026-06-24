#!/usr/bin/env bash
# Configure Docker: registry mirrors (+ optional HTTP proxy for dockerd).
#
# Usage:
#   ./scripts/setup-docker-proxy.sh                     # mirrors only (safe, recommended)
#   ./scripts/setup-docker-proxy.sh --with-proxy        # mirrors + proxy 127.0.0.1:2080
#   ./scripts/setup-docker-proxy.sh --with-proxy 127.0.0.1:7890
#   ./scripts/setup-docker-proxy.sh --recover           # fix docker.service failed to start
#   ./scripts/setup-docker-proxy.sh --remove            # remove all AegisFlow docker network config
set -euo pipefail

DROPIN_DIR="/etc/systemd/system/docker.service.d"
DROPIN_FILE="${DROPIN_DIR}/http-proxy.conf"
DAEMON_JSON="/etc/docker/daemon.json"
DEFAULT_PROXY="127.0.0.1:2080"

MIRRORS=(
  "https://docker.m.daocloud.io"
  "https://docker.1ms.run"
  "https://hub.rat.dev"
)

to_proxy_url() {
  local host="$1"
  if [[ "$host" != http://* && "$host" != https://* ]]; then
    echo "http://${host}"
  else
    echo "$host"
  fi
}

write_daemon_json() {
  local proxy_url="${1:-}"
  sudo mkdir -p /etc/docker
  if [[ -f "$DAEMON_JSON" ]]; then
    sudo cp "$DAEMON_JSON" "${DAEMON_JSON}.bak.$(date +%s)"
  fi
  sudo python3 - "$DAEMON_JSON" "$proxy_url" "${MIRRORS[@]}" <<'PY'
import json, sys, os

path = sys.argv[1]
proxy_url = sys.argv[2]
mirrors = sys.argv[3:]

data = {}
if os.path.exists(path):
    try:
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
    except (json.JSONDecodeError, OSError):
        data = {}

data["registry-mirrors"] = mirrors
# "proxies" in daemon.json only affects NEW containers' default env;
# keep it out — it has caused dockerd startup issues on some installs.
data.pop("proxies", None)

with open(path, "w", encoding="utf-8") as fh:
    json.dump(data, fh, indent=2)
    fh.write("\n")
PY
}

write_systemd_proxy() {
  local proxy_url="$1"
  sudo mkdir -p "$DROPIN_DIR"
  sudo tee "$DROPIN_FILE" >/dev/null <<EOF
[Service]
Environment="HTTP_PROXY=${proxy_url}"
Environment="HTTPS_PROXY=${proxy_url}"
Environment="NO_PROXY=localhost,127.0.0.1,::1"
EOF
}

remove_systemd_proxy() {
  sudo rm -f "$DROPIN_FILE"
}

restart_docker() {
  sudo systemctl daemon-reload
  if ! sudo systemctl restart docker; then
    echo ""
    echo "✗ docker 启动失败。正在回滚 systemd 代理配置并重试..."
    remove_systemd_proxy
    sudo systemctl daemon-reload
    sudo systemctl restart docker
    echo "✓ 已回滚代理，仅保留镜像加速。docker 应已恢复。"
    echo "  构建时如需代理，请用:"
    echo "    docker build --build-arg HTTP_PROXY=http://127.0.0.1:2080 --build-arg HTTPS_PROXY=http://127.0.0.1:2080 ..."
    return 1
  fi
  return 0
}

cmd="${1:-}"

case "$cmd" in
  --recover|-R)
    echo "▸ 恢复 Docker 服务..."
    remove_systemd_proxy
    write_daemon_json ""
    restart_docker || true
    echo ""
    echo "验证: docker info"
    exit 0
    ;;
  --remove|-r)
    remove_systemd_proxy
    if [[ -f "$DAEMON_JSON" ]]; then
      sudo rm -f "$DAEMON_JSON"
    fi
    sudo systemctl daemon-reload
    sudo systemctl restart docker
    echo "✓ 已移除镜像加速与代理配置"
    exit 0
    ;;
  --with-proxy)
    PROXY_HOST="${2:-$DEFAULT_PROXY}"
    PROXY_URL="$(to_proxy_url "$PROXY_HOST")"
    echo "▸ 配置镜像加速 + dockerd 代理 (${PROXY_URL})..."
    write_daemon_json ""
    write_systemd_proxy "$PROXY_URL"
    restart_docker
    echo "✓ 完成"
    ;;
  --mirror-only|"")
    echo "▸ 配置 Docker Hub 镜像加速（不修改 dockerd 代理，避免启动失败）..."
    remove_systemd_proxy
    write_daemon_json ""
    restart_docker
    echo "✓ 镜像加速已启用"
    echo ""
    echo "如需 dockerd 走代理（代理必须已启动）:"
    echo "  ./scripts/setup-docker-proxy.sh --with-proxy"
    ;;
  *)
    echo "未知参数: $cmd"
    echo "用法见脚本头部注释"
    exit 1
    ;;
esac

echo ""
sudo cat "$DAEMON_JSON" 2>/dev/null || true
echo ""
echo "验证:"
echo "  docker pull alpine:3.20"
echo "  cd ~/ZCodeProject/AegisFlow && sg docker -c './deploy.sh'"
