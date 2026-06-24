#!/usr/bin/env bash
# Build aegisflow/scanner-engine (requires host network — bridge often has no outbound).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${ROOT}/.env"
CONTEXT="${ROOT}/scanner-engine"
DOCKERFILE="${CONTEXT}/Dockerfile"

env_get() {
  grep -E "^${1}=" "$ENV_FILE" 2>/dev/null | head -1 | cut -d= -f2- || true
}

if [[ ! -f "$DOCKERFILE" ]]; then
  echo "错误: 找不到 $DOCKERFILE" >&2
  exit 1
fi

IMAGE_NAME="aegisflow/scanner-engine"
IMAGE_TAG="latest"
PROXY=""
HTTPS_PROXY_VAL=""
USE_MIRROR="1"

if [[ -f "$ENV_FILE" ]]; then
  IMAGE_NAME="$(env_get AEGIS_IMAGE_NAME)"
  IMAGE_TAG="$(env_get AEGIS_IMAGE_TAG)"
  PROXY="$(env_get AEGIS_BUILD_PROXY)"
  HTTPS_PROXY_VAL="$(env_get AEGIS_BUILD_HTTPS_PROXY)"
  USE_MIRROR="$(env_get AEGIS_ALPINE_MIRROR)"
fi

IMAGE_NAME="${IMAGE_NAME:-aegisflow/scanner-engine}"
IMAGE_TAG="${IMAGE_TAG:-latest}"
USE_MIRROR="${USE_MIRROR:-1}"
HTTPS_PROXY_VAL="${HTTPS_PROXY_VAL:-$PROXY}"

# --network=host：构建阶段复用宿主机网络（否则 apk 无法出网）
# 代理保持 127.0.0.1（host 网络下即宿主机代理端口）
echo "[build-scanner] image=${IMAGE_NAME}:${IMAGE_TAG}"
echo "[build-scanner] network=host (build container uses host outbound)"
echo "[build-scanner] proxy=${PROXY:-none}"
echo "[build-scanner] context=${CONTEXT}"

docker build \
  --network=host \
  --build-arg "USE_ALPINE_MIRROR=${USE_MIRROR}" \
  --build-arg "HTTP_PROXY=${PROXY}" \
  --build-arg "HTTPS_PROXY=${HTTPS_PROXY_VAL}" \
  --build-arg "NO_PROXY=localhost,127.0.0.1,host.docker.internal" \
  -t "${IMAGE_NAME}:${IMAGE_TAG}" \
  -f "${DOCKERFILE}" \
  "${CONTEXT}"
