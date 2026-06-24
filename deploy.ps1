# =============================================================================
# AegisFlow — Windows 一键部署
# =============================================================================
# 双击 deploy.bat，或在 PowerShell 中：
#   .\deploy.ps1                 完整部署（网关 + 扫描镜像）
#   .\deploy.ps1 -OpenBrowser    部署后自动打开浏览器（默认开启）
#   .\deploy.ps1 -SkipScannerBuild  仅启动 scan-gateway
#   .\deploy.ps1 -ForceScannerBuild 强制重建扫描镜像
#   .\deploy.ps1 -Reset          清除网关数据卷
#   .\deploy.ps1 -Help
#
# 依赖：Docker Desktop（Linux 容器模式）已启动
# =============================================================================
[CmdletBinding()]
param(
    [switch] $Reset,
    [switch] $SkipScannerBuild,
    [switch] $ForceScannerBuild,
    [switch] $OpenBrowser,
    [switch] $NoOpenBrowser,
    [switch] $Help
)

$ErrorActionPreference = 'Stop'
$global:LASTEXITCODE = 0

if (-not $NoOpenBrowser) {
    if (-not $PSBoundParameters.ContainsKey('OpenBrowser')) { $OpenBrowser = $true }
}

try {
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    $OutputEncoding = [System.Text.Encoding]::UTF8
    if ($PSVersionTable.PSVersion.Major -lt 7) { chcp 65001 | Out-Null }
} catch {}

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$EnvFile = Join-Path $RootDir '.env'
$EnvExample = Join-Path $RootDir '.env.example'
$Compose = Join-Path $RootDir 'docker-compose.yml'
$BuildScannerPs1 = Join-Path $RootDir 'scripts/build-scanner.ps1'
$ReportsDir = Join-Path $RootDir 'reports'
Set-Location $RootDir

function Write-Step { param($s) Write-Host "`n▸ $s" -ForegroundColor Cyan }
function Write-Ok { param($s) Write-Host "✓ $s" -ForegroundColor Green }
function Write-Warn { param($s) Write-Host "! $s" -ForegroundColor Yellow }
function Write-Die { param($s) Write-Host "✗ $s" -ForegroundColor Red; exit 1 }

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Read-EnvLines {
    if (-not (Test-Path $EnvFile)) { return @() }
    return ([System.IO.File]::ReadAllText($EnvFile, [System.Text.Encoding]::UTF8) -split "`r?`n")
}

function Write-EnvLines {
    param([string[]]$Lines)
    [System.IO.File]::WriteAllText($EnvFile, (($Lines -join "`n") + "`n"), $Utf8NoBom)
}

function Env-Get {
    param([string]$Key)
    $line = Read-EnvLines | Where-Object { $_ -match "^$Key=" } | Select-Object -First 1
    if (-not $line) { return '' }
    return $line.Substring($Key.Length + 1)
}

function Env-Set {
    param([string]$Key, [string]$Value)
    $lines = @(Read-EnvLines | Where-Object { $_ -ne '' -and $_ -ne $null })
    $found = $false
    $newLines = foreach ($l in $lines) {
        if ($l -match "^$Key=") { $found = $true; "$Key=$Value" } else { $l }
    }
    if (-not $found) { $newLines += "$Key=$Value" }
    Write-EnvLines $newLines
}

function New-Secret {
    param([int]$Len = 48)
    $chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    $bytes = New-Object 'byte[]' $Len
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    -join (0..($Len - 1) | ForEach-Object { $chars[$bytes[$_] % $chars.Length] })
}

function Wait-HttpOk {
    param([string]$Url, [int]$MaxAttempts = 30, [int]$SleepSec = 2)
    for ($i = 1; $i -le $MaxAttempts; $i++) {
        try {
            $r = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 5
            if ($r.StatusCode -eq 200) { return $true }
        } catch {}
        Start-Sleep -Seconds $SleepSec
    }
    return $false
}

if ($Help) {
    Get-Content $MyInvocation.MyCommand.Path | Select-Object -Skip 1 -First 16
    exit 0
}

Write-Step '第 0 步：环境预检'
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Die '未找到 docker。请安装 Docker Desktop 并启用 Linux 容器模式。'
}
& docker compose version *> $null
if ($LASTEXITCODE -ne 0) { Write-Die '未找到 docker compose 插件' }
& docker info *> $null
if ($LASTEXITCODE -ne 0) { Write-Die 'Docker 未运行。请先启动 Docker Desktop。' }
Write-Ok 'Docker / Docker Compose 就绪'

if ($Reset) {
    Write-Step '⚠ -Reset：清除 scan-gateway 数据卷（reports\ 保留）'
    $ans = Read-Host '确认清除？输入 YES 继续'
    if ($ans -ne 'YES') { Write-Ok '已取消'; exit 0 }
    & docker compose -f $Compose down -v *> $null
    Write-Ok '已清除网关数据卷'
}

Write-Step '第 1 步：准备 .env 与 reports 目录'
if (-not (Test-Path $EnvFile)) {
    if (-not (Test-Path $EnvExample)) { Write-Die "缺少 $EnvExample" }
    Copy-Item $EnvExample $EnvFile
    Write-Ok '从 .env.example 创建 .env'
}
if ([string]::IsNullOrWhiteSpace((Env-Get 'AEGIS_SCAN_API_KEY'))) {
    Env-Set 'AEGIS_SCAN_API_KEY' (New-Secret 48)
    Write-Ok '已生成 AEGIS_SCAN_API_KEY'
}
if ([string]::IsNullOrWhiteSpace((Env-Get 'AEGIS_SCAN_PORT'))) { Env-Set 'AEGIS_SCAN_PORT' '8090' }
if ([string]::IsNullOrWhiteSpace((Env-Get 'REPORTS_DIR'))) { Env-Set 'REPORTS_DIR' '/reports' }
if ([string]::IsNullOrWhiteSpace((Env-Get 'AEGIS_ALPINE_MIRROR'))) { Env-Set 'AEGIS_ALPINE_MIRROR' '1' }
# Windows 构建时推荐 host.docker.internal 访问宿主机代理
if ((Env-Get 'AEGIS_BUILD_PROXY') -match '127\.0\.0\.1') {
    Write-Warn '提示：Windows 构建扫描镜像时，建议 .env 中 AEGIS_BUILD_PROXY 使用 host.docker.internal 而非 127.0.0.1'
}
New-Item -ItemType Directory -Force -Path $ReportsDir | Out-Null
Write-Ok ('.env 就绪，扫描端口 ' + (Env-Get 'AEGIS_SCAN_PORT'))

Write-Step '第 2 步：构建并启动 scan-gateway'
& docker compose -f $Compose up -d --build scan-gateway
if ($LASTEXITCODE -ne 0) { Write-Die 'scan-gateway 启动失败' }
Write-Ok 'scan-gateway 已启动'

$scanPort = Env-Get 'AEGIS_SCAN_PORT'
$healthUrl = "http://localhost:$scanPort/api/health"
Write-Host "  等待健康检查 $healthUrl ..."
if (Wait-HttpOk $healthUrl) {
    Write-Ok 'Web 服务已就绪'
} else {
    Write-Warn '健康检查超时，请稍后手动打开控制台或查看: docker compose logs scan-gateway'
}

if (-not $SkipScannerBuild) {
    Write-Step '第 3 步：构建扫描引擎镜像'
    if (-not (Test-Path $BuildScannerPs1)) { Write-Die "缺少 $BuildScannerPs1" }
    $buildArgs = @{}
    if ($ForceScannerBuild) { $buildArgs['Force'] = $true }
    & $BuildScannerPs1 @buildArgs
    if ($LASTEXITCODE -ne 0) {
        Write-Die '扫描镜像构建失败。无代理时可设 .env: AEGIS_BUILD_PROXY='
    }
    Write-Ok '扫描镜像已更新（日志应显示「阶段 3/3：报告归档」而非「上送报告」）'
} else {
    Write-Step '第 3 步：跳过扫描镜像构建（-SkipScannerBuild）'
}

Write-Step '部署完成'
$apiKey = Env-Get 'AEGIS_SCAN_API_KEY'
$consoleUrl = "http://localhost:$scanPort"

Write-Host @"

  ╔══════════════════════════════════════════════════╗
  ║           AegisFlow 扫描控制台已就绪              ║
  ╚══════════════════════════════════════════════════╝

  控制台地址 : $consoleUrl
  API Key    : $apiKey
  报告目录   : $ReportsDir

  使用步骤:
    1. 打开控制台，粘贴 API Key
    2. 输入扫描目标（例如 scanme.nmap.org）
    3. 启动扫描 → 完成后点击「查看报告」

"@ -ForegroundColor White

if ($OpenBrowser) {
    Write-Ok "正在打开浏览器: $consoleUrl"
    Start-Process $consoleUrl
}
