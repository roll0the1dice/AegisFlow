@echo off
REM AegisFlow one-click deploy - Windows launcher
REM   deploy.bat          full deploy
REM   deploy.bat -Reset   wipe gateway volume
REM   deploy.bat -Help

setlocal
chcp 65001 >nul
set "HERE=%~dp0"
set "PS1=%HERE%deploy.ps1"
where pwsh >nul 2>&1 && set "PSEXE=pwsh" || set "PSEXE=powershell"
if not exist "%PS1%" ( echo [deploy] %PS1% not found & exit /b 1 )
"%PSEXE%" -NoProfile -ExecutionPolicy Bypass -File "%PS1%" %*
exit /b %errorlevel%
