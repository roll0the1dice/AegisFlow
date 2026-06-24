@echo off
REM 强制重建扫描引擎镜像（修复旧版 DefectDojo 上送逻辑等）
cd /d "%~dp0.."
echo.
echo  Rebuilding aegisflow/scanner-engine ...
echo.
where pwsh >nul 2>&1 && set "PSEXE=pwsh" || set "PSEXE=powershell"
"%PSEXE%" -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-scanner.ps1" -Force
echo.
if %errorlevel% neq 0 ( pause & exit /b %errorlevel% )
echo Done. Re-run scan from http://localhost:8090
pause
