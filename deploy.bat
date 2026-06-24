@echo off
REM ===========================================================================
REM AegisFlow one-click deploy - Windows launcher
REM ===========================================================================
REM Calls deploy.ps1 with a relaxed execution policy (no system change needed).
REM
REM Usage:
REM   double-click deploy.bat                  full deploy
REM   deploy.bat -CenterOnly                   control center only
REM   deploy.bat -Reset                         wipe volumes, fresh deploy
REM   deploy.bat -Help
REM
REM Prefers PowerShell 7 (pwsh), falls back to Windows PowerShell 5.1.
REM ===========================================================================

setlocal
chcp 65001 >nul
set "HERE=%~dp0"
set "PS1=%HERE%deploy.ps1"

REM Locate PowerShell
where pwsh >nul 2>&1 && set "PSEXE=pwsh" || set "PSEXE=powershell"

if not exist "%PS1%" (
    echo [deploy] %PS1% not found
    exit /b 1
)

REM -ExecutionPolicy Bypass applies to this process only (no system change)
REM -NoProfile avoids user profile interference
"%PSEXE%" -NoProfile -ExecutionPolicy Bypass -File "%PS1%" %*

REM Preserve PowerShell exit code
exit /b %errorlevel%
