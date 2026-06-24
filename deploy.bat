@echo off
REM ===========================================================================
REM  AegisFlow Windows 一键部署
REM ===========================================================================
REM  用法：
REM    双击本文件                    完整部署并打开浏览器
REM    deploy.bat -Reset             清除网关数据卷后重新部署
REM    deploy.bat -SkipScannerBuild  仅启动控制台（不构建扫描镜像）
REM    deploy.bat -ForceScannerBuild 强制重建扫描镜像
REM    deploy.bat -NoOpenBrowser     部署后不自动打开浏览器
REM    deploy.bat -Help
REM
REM  需要：Docker Desktop（Linux 容器）已启动
REM ===========================================================================

setlocal EnableExtensions
chcp 65001 >nul 2>&1
title AegisFlow Deploy
cd /d "%~dp0"

set "PS1=%~dp0deploy.ps1"
if not exist "%PS1%" (
    echo [错误] 找不到 deploy.ps1
    pause
    exit /b 1
)

where pwsh >nul 2>&1
if %errorlevel% equ 0 (
    set "PSEXE=pwsh"
) else (
    set "PSEXE=powershell"
)

echo.
echo  AegisFlow 一键部署（Windows）
echo  -----------------------------
echo.

"%PSEXE%" -NoProfile -ExecutionPolicy Bypass -File "%PS1%" %*
set "RC=%errorlevel%"

echo.
if %RC% neq 0 (
    echo [失败] 退出码 %RC% 。请确认 Docker Desktop 已运行。
    pause
    exit /b %RC%
)

echo [完成] 按任意键关闭窗口...
pause >nul
exit /b 0
