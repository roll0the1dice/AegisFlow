# scan-gateway — multi-stage: React UI + FastAPI (国内镜像加速)
FROM node:22-alpine AS ui

WORKDIR /build/frontend

# npm 国内镜像（npmmirror）
RUN npm config set registry https://registry.npmmirror.com \
  && npm config set fetch-retries 5 \
  && npm config set fetch-retry-mintimeout 20000 \
  && npm config set fetch-retry-maxtimeout 120000

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ .
COPY app ../app
RUN npm run build

FROM python:3.12-alpine

WORKDIR /app

ARG USE_ALPINE_MIRROR=1
RUN if [ "$USE_ALPINE_MIRROR" = "1" ]; then \
      ALPINE_VER="$(cut -d. -f1,2 /etc/alpine-release)"; \
      printf '%s/main\n%s/community\n' \
        "https://mirrors.tuna.tsinghua.edu.cn/alpine/v${ALPINE_VER}" \
        "https://mirrors.tuna.tsinghua.edu.cn/alpine/v${ALPINE_VER}" \
        > /etc/apk/repositories; \
    fi \
  && apk add --no-cache ca-certificates

COPY requirements.txt .
# PyPI 国内镜像（清华）
RUN pip install --no-cache-dir \
    -i https://pypi.tuna.tsinghua.edu.cn/simple \
    --trusted-host mirrors.tuna.tsinghua.edu.cn \
    -r requirements.txt

COPY app ./app
COPY --from=ui /build/app/static ./app/static

ENV PYTHONUNBUFFERED=1
EXPOSE 8090

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8090"]
