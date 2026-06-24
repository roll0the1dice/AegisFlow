# =============================================================================
# AegisFlow (神盾流) 全容器自动化版 —— 一键部署脚本 (Windows PowerShell 版)
# =============================================================================
# 与 deploy.sh 功能等价：配置环境 → 启动控制中心 → 等待就绪 →
#   自动取 API Token 回填 → 构建扫描镜像。幂等可重跑。
#
# 用法（任选其一）：
#  powershell -ExecutionPolicy Bypass -File deploy.ps1                 完整部署
#   .\deploy.ps1 -CenterOnly                                          仅控制中心
#   .\deploy.ps1 -Reset                                                清空数据卷后全新部署
#   .\deploy.ps1 -Help
#
# 或直接双击 deploy.bat（自动绕过执行策略）。
#
# 兼容 Windows PowerShell 5.1（Win10/11 自带）与 PowerShell 7+。
# 依赖：docker / docker compose / curl 或 Invoke-WebRequest
# =============================================================================
[CmdletBinding()]
param(
    [switch] $CenterOnly,
    [switch] $Reset,
    [switch] $Help
)

$ErrorActionPreference = 'Stop'
# docker compose 等命令即使返回非零也不立即中断（脚本内自行判断）
$global:LASTEXITCODE = 0

# Windows 终端默认 GBK，会导致中文步骤提示乱码
try {
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
    $OutputEncoding = [System.Text.Encoding]::UTF8
    if ($PSVersionTable.PSVersion.Major -lt 7) { chcp 65001 | Out-Null }
} catch {}

# ---------- 路径 -------------------------------------------------------------
$RootDir    = Split-Path -Parent $MyInvocation.MyCommand.Path
$EnvFile    = Join-Path $RootDir '.env'
$EnvExample = Join-Path $RootDir '.env.example'
$Compose    = Join-Path $RootDir 'docker-compose.yml'
$ScannerDir = Join-Path $RootDir 'scanner-engine'
Set-Location $RootDir

# 镜像名（须与 orchestrator/aegisctl.sh 一致）
$ImageName = 'aegisflow/scanner-engine'
$ImageTag  = 'latest'

# ---------- 输出辅助 ---------------------------------------------------------
function Write-Step  { param($s) Write-Host "`n" -NoNewline; Write-Host ("▸ " + $s) -ForegroundColor Cyan }
function Write-Ok    { param($s) Write-Host ("✓ " + $s) -ForegroundColor Green }
function Write-Warn2 { param($s) Write-Host ("! " + $s) -ForegroundColor Yellow }
function Write-Die   {
    param($s)
    Write-Host ("✗ " + $s) -ForegroundColor Red
    exit 1
}

# ---------- .env 读写（键值对，统一用无 BOM 的 UTF-8，避免 PS5.1 编码坑）------
# PS5.1 的 Get-Content 默认按 ANSI(GBK) 读、Set-Content -Encoding UTF8 带 BOM，
# 中英文混排或经多次读写会乱码。这里用 [System.IO.File] API 显式按无 BOM UTF-8。
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Read-EnvLines {
    if (-not (Test-Path $EnvFile)) { return @() }
    # 自动识别有无 BOM；UTF8Encoding(false) 写入的文件按 UTF-8 读即可
    $raw = [System.IO.File]::ReadAllText($EnvFile, [System.Text.Encoding]::UTF8)
    return $raw -split "`r?`n"
}

function Write-EnvLines {
    param([string[]]$Lines)
    $content = ($Lines -join "`n") + "`n"
    [System.IO.File]::WriteAllText($EnvFile, $content, $Utf8NoBom)
}

function Env-Get {
    param([string]$Key)
    if (-not (Test-Path $EnvFile)) { return '' }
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

# 动态取 compose 某服务对应的容器名（project-service-1 格式）
# 用 -a 包含已停止的容器（initializer 建表后会 exit 0，默认 ps 不显示）
function Get-ContainerName {
    param([string]$Service)
    $id = (& docker compose -f $Compose ps -aq $Service 2>$null | Select-Object -First 1)
    if (-not $id) { return '' }
    $name = (& docker inspect --format='{{.Name}}' $id.Trim() 2>$null)
    return ("$name" -replace '^/', '').Trim()
}

function New-Secret {
    param([int]$Len = 48)
    # 用加密随机源生成字母数字字符串（安全）
    Add-Type -AssemblyName System.Web -ErrorAction SilentlyContinue
    if ($Len -lt 1) { $Len = 1 }
    $chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    $bytes = New-Object 'byte[]' $Len
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $sb = New-Object System.Text.StringBuilder $Len
    for ($i = 0; $i -lt $Len; $i++) {
        [void]$sb.Append($chars[$bytes[$i] % $chars.Length])
    }
    return $sb.ToString()
}

# 判断 key 是否为空或仍为 "change-me" 占位符
function Test-Placeholder {
    param([string]$v)
    return ([string]::IsNullOrWhiteSpace($v) -or $v -match 'change-me')
}

function Ensure-Secret {
    param([string]$Key)
    $cur = Env-Get $Key
    if (Test-Placeholder $cur) {
        Env-Set $Key (New-Secret 64)
        Write-Ok "已为 $Key 生成强随机值"
    }
}

# =============================================================================
# 0. 帮助
# =============================================================================
if ($Help) {
    Write-Host ''
    Write-Host 'AegisFlow 一键部署脚本（Windows PowerShell 版）' -ForegroundColor Cyan
    Write-Host ''
    Write-Host '用法：'
    Write-Host '  .\deploy.ps1                  完整一键部署（推荐）'
    Write-Host '  .\deploy.ps1 -CenterOnly      只起控制中心，不构建扫描镜像'
    Write-Host '  .\deploy.ps1 -Reset           警告：先清掉控制中心数据卷，全新部署'
    Write-Host '  .\deploy.ps1 -Help            显示本帮助'
    Write-Host ''
    Write-Host '或直接双击 deploy.bat（自动绕过 PowerShell 执行策略）。'
    Write-Host ''
    Write-Host '依赖：docker / docker compose （Docker Desktop 自带）'
    Write-Host '兼容：Windows PowerShell 5.1（Win10/11 自带）与 PowerShell 7+'
    Write-Host ''
    return
}

# =============================================================================
# 1. 预检
# =============================================================================
Write-Step '第 0 步：环境预检'

function Test-Command {
    param([string]$Name)
    return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}

if (-not (Test-Command 'docker')) {
    Write-Die '未找到 docker，请先安装 Docker Desktop 并启动。'
}
# docker compose 子命令检测
& docker compose version 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Die '未找到 docker compose 插件（需 Docker Desktop 或 Compose v2）。'
}
& docker info 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Die 'docker 守护进程未运行。请先启动 Docker Desktop。'
}
# curl：Win10+ 自带 curl.exe；否则用 Invoke-WebRequest 兜底（见 WaitForUrl）
Write-Ok 'docker / docker compose 就绪'

# 处理 -Reset
if ($Reset) {
    Write-Step '⚠ -Reset：清除控制中心全部数据卷（漏洞历史/账号将丢失）'
    $ans = Read-Host '确认清除？输入 YES 继续'
    if ($ans -ne 'YES') { Write-Ok '已取消，退出。'; exit 0 }
    & docker compose -f $Compose down -v 2>$null | Out-Null
    Remove-Item $EnvFile -ErrorAction SilentlyContinue
    Write-Ok '已清除旧环境。'
}

# =============================================================================
# 2. 生成 .env（首次或补全强随机密钥）
# =============================================================================
Write-Step '第 1 步：准备 .env 配置'
if (-not (Test-Path $EnvFile)) {
    if (-not (Test-Path $EnvExample)) { Write-Die "缺少 $EnvExample，无法初始化。" }
    Copy-Item $EnvExample $EnvFile
    Write-Ok '从模板创建 .env'
}

Ensure-Secret 'DD_SECRET_KEY'
Ensure-Secret 'DD_CREDENTIAL_AES_256_KEY'
Ensure-Secret 'DD_DATABASE_PASSWORD'
Ensure-Secret 'AEGIS_SCAN_API_KEY'

if ([string]::IsNullOrWhiteSpace((Env-Get 'DD_PORT')))           { Env-Set 'DD_PORT' '8080' }
if ([string]::IsNullOrWhiteSpace((Env-Get 'AEGIS_SCAN_PORT')))  { Env-Set 'AEGIS_SCAN_PORT' '8090' }
if ([string]::IsNullOrWhiteSpace((Env-Get 'DD_DATABASE_NAME')))  { Env-Set 'DD_DATABASE_NAME' 'defectdojo' }
if ([string]::IsNullOrWhiteSpace((Env-Get 'DD_DATABASE_USER')))  { Env-Set 'DD_DATABASE_USER' 'defectdojo' }
if ([string]::IsNullOrWhiteSpace((Env-Get 'DD_ADMIN_USER')))     { Env-Set 'DD_ADMIN_USER' 'admin' }
if ([string]::IsNullOrWhiteSpace((Env-Get 'DD_ADMIN_PASSWORD'))) { Env-Set 'DD_ADMIN_PASSWORD' ("Aegis-" + (New-Secret 12)) }

# 拼好 DD_DATABASE_URL 写入 .env（compose 各服务统一读取它）
# 协议用 postgresql://（官方默认）；主机名 postgres 是 compose 服务名
$dbPw  = Env-Get 'DD_DATABASE_PASSWORD'
$dbUsr = Env-Get 'DD_DATABASE_USER'
$dbNm  = Env-Get 'DD_DATABASE_NAME'
Env-Set 'DD_DATABASE_URL' "postgresql://${dbUsr}:${dbPw}@postgres:5432/${dbNm}"
Env-Set 'DD_CELERY_BROKER_URL' 'redis://valkey:6379/0'
Write-Ok (".env 配置就绪（管理员: " + (Env-Get 'DD_ADMIN_USER') + ' / 端口: ' + (Env-Get 'DD_PORT') + '）')

# =============================================================================
# 3. 启动控制中心
# =============================================================================
Write-Step '第 2 步：启动控制中心（DefectDojo 集群）与扫描网关'
& docker compose -f $Compose up -d --build
if ($LASTEXITCODE -ne 0) { Write-Die 'docker compose up 失败，请查看上方输出。' }
Write-Ok '已下发启动指令，后台初始化中……'

# =============================================================================
# 4. 等待就绪：initializer（建表）→ Web
# =============================================================================
Write-Step '第 3 步：等待控制中心就绪（首次约 1–3 分钟）'

function Get-ContainerStatus {
    param([string]$Name)
    $s = & docker inspect --format='{{.State.Status}}' $Name 2>$null
    return "$s".Trim()
}
function Get-ContainerExitCode {
    param([string]$Name)
    $c = & docker inspect --format='{{.State.ExitCode}}' $Name 2>$null
    return "$c".Trim()
}

# initializer 完成建表后会 exit 0（compose 依赖保证 uwsgi 在其之后才启动）
Write-Host '  等待数据库迁移 (initializer) 完成 ...' -NoNewline
$ok = $false
for ($i = 1; $i -le 90; $i++) {
    $initCtr = Get-ContainerName 'initializer'
    if ($initCtr) {
        $st = Get-ContainerStatus $initCtr
        if ($st -eq 'exited') {
            $rc = Get-ContainerExitCode $initCtr
            if ($rc -eq '0') { $ok = $true; break } else { Write-Die "initializer 退出码 $rc，请查 docker compose logs initializer" }
        }
    }
    Start-Sleep -Seconds 3
}
if ($ok) { Write-Ok '数据库迁移完成' } else { Write-Die 'initializer 90×3s 内未完成，请查 docker compose logs initializer。' }

# 等 Web 可访问
$port    = Env-Get 'DD_PORT'
$baseUrl = "http://localhost:$port"

function Test-Url {
    param([string]$Url)
    # 注意：PS5.1 里 curl 是 Invoke-WebRequest 的别名，必须用 -CommandType Application
    # 才能匹配真正的 curl.exe，避免把 -fsS 当成 Invoke-WebRequest 的参数。
    # 多个匹配时只取第一个 .Source（否则 PS 会把多个路径拼成一个非法命令名）。
    $curl = Get-Command curl.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($curl) {
        & $curl.Source -fsS -o NUL --max-time 5 $Url 2>$null
        return ($LASTEXITCODE -eq 0)
    }
    try {
        $null = Invoke-WebRequest -Uri $Url -TimeoutSec 5 -UseBasicParsing -ErrorAction Stop
        return $true
    } catch { return $false }
}

Write-Host "  等待 Web 服务就绪: $baseUrl ... " -NoNewline
$ok = $false
for ($i = 1; $i -le 60; $i++) {
    if (Test-Url "$baseUrl/login") { $ok = $true; break }
    Start-Sleep -Seconds 3
}
if ($ok) { Write-Ok 'Web 服务已就绪' } else { Write-Die "Web 60×3s 内未响应，请查 docker compose logs nginx" }

# =============================================================================
# 5. 自动获取管理员 API Token 并回填
# =============================================================================
Write-Step '第 4 步：自动获取管理员 API Token 并回填'
$adminUser = Env-Get 'DD_ADMIN_USER'
$adminPw   = Env-Get 'DD_ADMIN_PASSWORD'
$ddDb      = Env-Get 'DD_DATABASE_NAME'
$ddDbUser  = Env-Get 'DD_DATABASE_USER'

function Get-TokenViaRest {
    param([string]$User, [string]$Pass)
    $body = @{ username = $User; password = $Pass } | ConvertTo-Json -Compress
    try {
        # DefectDojo v2 正确端点是 /api/v2/api-token-auth/（不是 get-token）
        $resp = Invoke-WebRequest -Uri "$baseUrl/api/v2/api-token-auth/" -Method Post `
                -ContentType 'application/json' -Body $body -TimeoutSec 10 -UseBasicParsing -ErrorAction Stop
        $obj = $resp.Content | ConvertFrom-Json -ErrorAction Stop
        if ($obj.token) { return @{ Source = 'REST'; Token = $obj.token } }
    } catch {}
    return $null
}

function Get-TokenViaDb {
    param([string]$User)
    # DefectDojo 的 API token 存在 authtoken_token 表（DRF authtoken），不是 dojo_user
    $pgCtr = Get-ContainerName 'postgres'
    if (-not $pgCtr) { return $null }
    $sql = "SELECT t.key FROM authtoken_token t JOIN auth_user u ON u.id=t.user_id WHERE u.username='$User';"
    $raw = & docker exec $pgCtr psql -U $ddDbUser -d $ddDb -tAc $sql 2>$null
    $t = "$raw".Trim()
    if ($t) { return @{ Source = 'DB'; Token = $t } }
    return $null
}

# 若 .env 密码与 initializer 建表时的密码不一致（如 .env 被重建过），
# REST 登录会失败。此时用 Django shell 把密码重置为 .env 中的值，再重试。
function Reset-AdminPassword {
    param([string]$User, [string]$Pass)
    $uwsgiCtr = Get-ContainerName 'uwsgi'
    if (-not $uwsgiCtr) { return $false }
    Write-Warn2 "admin 密码可能不匹配，通过 Django shell 重置为 .env 中的值..."
    $py = "from django.contrib.auth import get_user_model; u=get_user_model().objects.get(username='$User'); u.set_password('$Pass'); u.save()"
    & docker exec $uwsgiCtr python manage.py shell -c $py 2>&1 | Out-Null
    return ($LASTEXITCODE -eq 0)
}

$token = $null
$didReset = $false
for ($i = 1; $i -le 20; $i++) {
    $token = Get-TokenViaRest -User $adminUser -Pass $adminPw
    if ($token) { break }
    $token = Get-TokenViaDb -User $adminUser
    if ($token) { break }
    # REST 与 DB 都拿不到：若是首次遇到，尝试重置密码后继续轮询
    if (-not $didReset) {
        $didReset = $true
        $null = Reset-AdminPassword -User $adminUser -Pass $adminPw
    }
    Start-Sleep -Seconds 3
}

if ($token) {
    Env-Set 'AEGIS_DD_URL' "http://host.docker.internal:$port"
    Env-Set 'AEGIS_DD_TOKEN' $token.Token
    Write-Ok ("已自动获取并回填 AEGIS_DD_TOKEN（来源: " + $token.Source + '）')
    # scan-gateway 在 Token 回填前已启动，需重建以注入最新环境变量
    & docker compose -f $Compose up -d scan-gateway 2>&1 | Out-Null
    Write-Ok '已重启扫描网关（加载最新 AEGIS_DD_TOKEN）'
} else {
    Write-Warn2 "自动获取 Token 失败。请手动登录 $baseUrl → Profile → API Key，回填 .env 的 AEGIS_DD_TOKEN。"
}

# =============================================================================
# 6. 构建扫描引擎镜像
# =============================================================================
if ($CenterOnly) {
    Write-Step '跳过扫描镜像构建（-CenterOnly）'
} else {
    Write-Step "第 5 步：构建一次性扫描引擎镜像 ${ImageName}:$ImageTag"
    # 用 docker image ls -q 检测：镜像存在返回 ID，不存在返回空（无 stderr 报错，
    # 避免 $ErrorActionPreference=Stop 把 inspect 的 stderr 当致命错误）
    $imgId = & docker image ls "${ImageName}:$ImageTag" -q 2>$null
    if ($imgId) {
        Write-Ok '镜像已存在，跳过（如需重建请先 docker rmi）'
    } else {
        & docker build -t "${ImageName}:$ImageTag" $ScannerDir
        if ($LASTEXITCODE -ne 0) { Write-Die '扫描镜像构建失败，请查看上方输出。' }
        Write-Ok '镜像构建完成'
    }
}

# =============================================================================
# 7. 部署总结
# =============================================================================
Write-Step '部署完成 🎉'
$tokenDisplay = if ($token) { $token.Token } else { '(未自动获取，请手动回填)' }
$tokenState   = if ($token) { '已回填 .env' } else { '⚠ 需手动回填 .env 的 AEGIS_DD_TOKEN' }
$scanPort     = Env-Get 'AEGIS_SCAN_PORT'
$scanKey      = Env-Get 'AEGIS_SCAN_API_KEY'
$scanUrl      = "http://localhost:$scanPort"

Write-Host ''
Write-Host '  AegisFlow 控制中心' -ForegroundColor White
Write-Host '  ─────────────────────────────────────────'
Write-Host "  Web 地址 : $baseUrl"
Write-Host "  管理员   : $adminUser"
Write-Host "  密码     : $adminPw"
Write-Host "  API Token: $tokenDisplay"
Write-Host "  Token 状态: $tokenState"
Write-Host ''
Write-Host '  AegisFlow 扫描控制台（浏览器发起扫描）' -ForegroundColor White
Write-Host '  ─────────────────────────────────────────'
Write-Host "  扫描页面 : $scanUrl"
Write-Host "  API Key  : $scanKey"
Write-Host '  打开扫描页面 → 输入目标 → 启动扫描 → 点击「漏洞看板」查看结果'
Write-Host ''
Write-Host '  下一步 —— 浏览器发起扫描（推荐）:' -ForegroundColor White
Write-Host '  ─────────────────────────────────────────'
Write-Host "  打开 $scanUrl → 输入 API Key → 填写目标 → 启动扫描"
Write-Host ''
Write-Host '  命令行扫描（CI/CD 可选）:' -ForegroundColor White
Write-Host '  ─────────────────────────────────────────'
Write-Host '  .\orchestrator\aegisctl.bat scan --target <IP/网段/域名>'
Write-Host ''
Write-Host '  常用运维命令:' -ForegroundColor White
Write-Host '  ─────────────────────────────────────────'
Write-Host '  docker compose ps             查看控制中心状态'
Write-Host '  docker compose logs -f        跟踪日志'
Write-Host '  docker compose down           停止（保留数据）'
Write-Host '  .\orchestrator\aegisctl.bat scan --target X   一键扫描'
Write-Host ''

if (-not $token) {
    Write-Warn2 '记得登录 Web → Profile → API Key，把 Token 填入 .env 的 AEGIS_DD_TOKEN 后再扫描。'
}
