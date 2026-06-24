# Build aegisflow/scanner-engine on Windows (native PowerShell).
# Usage: .\scripts\build-scanner.ps1 [-Force]
[CmdletBinding()]
param([switch] $Force)

$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$EnvFile = Join-Path $Root '.env'
$Context = Join-Path $Root 'scanner-engine'
$Dockerfile = Join-Path $Context 'Dockerfile'

function Env-Get {
    param([string]$Key)
    if (-not (Test-Path $EnvFile)) { return '' }
    $line = Get-Content $EnvFile -Encoding UTF8 | Where-Object { $_ -match "^$Key=" } | Select-Object -First 1
    if (-not $line) { return '' }
    return $line.Substring($Key.Length + 1)
}

function Normalize-BuildProxy {
    param([string]$Url)
    if ([string]::IsNullOrWhiteSpace($Url)) { return '' }
    # Docker build 容器内访问宿主机代理需 host.docker.internal（Windows / Docker Desktop）
    return $Url -replace '127\.0\.0\.1', 'host.docker.internal' -replace 'localhost', 'host.docker.internal'
}

if (-not (Test-Path $Dockerfile)) {
    Write-Error "找不到 $Dockerfile"
    exit 1
}

$ImageName = Env-Get 'AEGIS_IMAGE_NAME'
$ImageTag = Env-Get 'AEGIS_IMAGE_TAG'
$Proxy = Env-Get 'AEGIS_BUILD_PROXY'
$HttpsProxy = Env-Get 'AEGIS_BUILD_HTTPS_PROXY'
$UseMirror = Env-Get 'AEGIS_ALPINE_MIRROR'

if ([string]::IsNullOrWhiteSpace($ImageName)) { $ImageName = 'aegisflow/scanner-engine' }
if ([string]::IsNullOrWhiteSpace($ImageTag)) { $ImageTag = 'latest' }
if ([string]::IsNullOrWhiteSpace($UseMirror)) { $UseMirror = '1' }
if ([string]::IsNullOrWhiteSpace($HttpsProxy)) { $HttpsProxy = $Proxy }

$Proxy = Normalize-BuildProxy $Proxy
$HttpsProxy = Normalize-BuildProxy $HttpsProxy
$FullImage = "${ImageName}:${ImageTag}"

if (-not $Force) {
    docker image inspect $FullImage *> $null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[build-scanner] 镜像已存在: $FullImage（加 -Force 强制重建）" -ForegroundColor Green
        exit 0
    }
}

Write-Host "[build-scanner] image=$FullImage"
$proxyDisplay = if ([string]::IsNullOrWhiteSpace($Proxy)) { 'none' } else { $Proxy }
Write-Host "[build-scanner] proxy=$proxyDisplay"
Write-Host "[build-scanner] context=$Context"

# Windows Docker Desktop 不支持 build --network=host，依赖 build-arg 代理 + 国内 apk 镜像
$buildArgs = @(
    '--build-arg', "USE_ALPINE_MIRROR=$UseMirror",
    '--build-arg', "HTTP_PROXY=$Proxy",
    '--build-arg', "HTTPS_PROXY=$HttpsProxy",
    '--build-arg', 'NO_PROXY=localhost,127.0.0.1,host.docker.internal'
)

& docker build @buildArgs -t $FullImage -f $Dockerfile $Context
if ($LASTEXITCODE -ne 0) {
    Write-Host "[build-scanner] 构建失败。可检查 .env 中 AEGIS_BUILD_PROXY / AEGIS_ALPINE_MIRROR" -ForegroundColor Red
    exit $LASTEXITCODE
}

Write-Host "[build-scanner] 完成: $FullImage" -ForegroundColor Green
