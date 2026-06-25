#!/usr/bin/env bash
# Build scan-gateway React UI into scan-gateway/app/static (dev / CI without full image rebuild)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$ROOT/scan-gateway/app/static"

echo "[build-frontend] building in container (npm: npmmirror.com)"
docker run --rm \
  -v "$ROOT/scan-gateway:/build" \
  -w /build/frontend \
  node:22-alpine sh -c '
    set -eux
    npm config set registry https://registry.npmmirror.com
    rm -rf node_modules
    npm ci
    npm run build
  '

echo "[build-frontend] output:"
ls -la "$OUT"
