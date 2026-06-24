# =============================================================================
# AegisFlow — 一键部署 (Windows PowerShell)
# =============================================================================
# 启动 scan-gateway（8090）并构建扫描引擎镜像。
#
#   .\deploy.ps1
#   .\deploy.ps1 -Reset
#   .\deploy.ps1 -Help
# =============================================================================
[CmdletBinding()]
param(
    [switch] $Reset,
    [switch] $Help
)

$ErrorActionPreference = 'Stop'
$global:LASTEXITCODE = 0

try {
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    $OutputEncoding = [System.Text.Encoding]::UTF8
    if ($PSVersionTable.PSVersion.Major -lt 7) { chcp 65001 | Out-Null }
} catch {}

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$EnvFile = Join-Path $RootDir '.env'
$EnvExample = Join-Path $RootDir '.env.example'
$Compose = Join-Path $RootDir 'docker-compose.yml'
Set-Location $RootDir

function Write-Step { param($s) Write-Host "`n▸ $s" -ForegroundColor Cyan }
function Write-Ok { param($s) Write-Host "✓ $s" -ForegroundColor Green }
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

if ($Help) {
    Get-Content $MyInvocation.MyCommand.Path | Select-Object -Skip 1 -First 12
    exit 0
}

Write-Step '第 0 步：环境预检'
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { Write-Die '未找到 docker' }
& docker compose version *> $null; if ($LASTEXITCODE -ne 0) { Write-Die '未找到 docker compose' }
& docker info *> $null; if ($LASTEXITCODE -ne 0) { Write-Die 'docker 守护进程未运行' }
Write-Ok 'docker / docker compose 就绪'

if ($Reset) {
    Write-Step '⚠ -Reset：清除 scan-gateway 数据卷'
    $ans = Read-Host '确认清除？输入 YES 继续'
    if ($ans -ne 'YES') { Write-Ok '已取消'; exit 0 }
    & docker compose -f $Compose down -v *> $null
    Write-Ok '已清除网关数据卷'
}

Write-Step '第 1 步：准备 .env'
if (-not (Test-Path $EnvFile)) {
    if (-not (Test-Path $EnvExample)) { Write-Die "缺少 $EnvExample" }
    Copy-Item $EnvExample $EnvFile
    Write-Ok '从模板创建 .env'
}
if ([string]::IsNullOrWhiteSpace((Env-Get 'AEGIS_SCAN_API_KEY'))) {
    Env-Set 'AEGIS_SCAN_API_KEY' (New-Secret 48)
    Write-Ok '已为 AEGIS_SCAN_API_KEY 生成随机值'
}
if ([string]::IsNullOrWhiteSpace((Env-Get 'AEGIS_SCAN_PORT'))) { Env-Set 'AEGIS_SCAN_PORT' '8090' }
if ([string]::IsNullOrWhiteSpace((Env-Get 'REPORTS_DIR'))) { Env-Set 'REPORTS_DIR' '/reports' }
Write-Ok ('.env 就绪（端口: ' + (Env-Get 'AEGIS_SCAN_PORT') + '）')

Write-Step '第 2 步：启动 scan-gateway'
& docker compose -f $Compose up -d --build scan-gateway
if ($LASTEXITCODE -ne 0) { Write-Die 'scan-gateway 启动失败' }
Write-Ok 'scan-gateway 已启动'

Write-Step '第 3 步：构建扫描引擎镜像'
$imageName = Env-Get 'AEGIS_IMAGE_NAME'; if ([string]::IsNullOrWhiteSpace($imageName)) { $imageName = 'aegisflow/scanner-engine' }
$imageTag = Env-Get 'AEGIS_IMAGE_TAG'; if ([string]::IsNullOrWhiteSpace($imageTag)) { $imageTag = 'latest' }
$fullImage = "${imageName}:${imageTag}"
& docker image inspect $fullImage *> $null
if ($LASTEXITCODE -eq 0) {
    Write-Ok "镜像 $fullImage 已存在，跳过"
} else {
    & (Join-Path $RootDir 'scripts/build-scanner.sh')
    if ($LASTEXITCODE -ne 0) { Write-Die '扫描镜像构建失败' }
    Write-Ok '镜像构建完成'
}

Write-Step '部署完成 🎉'
$scanPort = Env-Get 'AEGIS_SCAN_PORT'
$apiKey = Env-Get 'AEGIS_SCAN_API_KEY'
Write-Host @"

  AegisFlow 扫描控制台
  ─────────────────────────────────────────
  地址     : http://localhost:$scanPort
  API Key  : $apiKey
  报告目录 : .\reports

  打开控制台 → 输入 API Key → 启动扫描 → 查看报告

"@
