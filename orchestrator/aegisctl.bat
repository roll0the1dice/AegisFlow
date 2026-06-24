@echo off
REM ===========================================================================
REM AegisFlow control script - Windows launcher
REM ===========================================================================
REM Forwards all args to aegisctl.sh via git-bash or WSL.
REM Requires Git for Windows (bash) or WSL to be installed.
REM
REM Usage:
REM   aegisctl center up
REM   aegisctl build
REM   aegisctl scan --target 192.168.1.0/24
REM   aegisctl help
REM ===========================================================================

setlocal
set "SCRIPT_DIR=%~dp0"

REM Try git-bash first (bundled with Git for Windows)
where bash >nul 2>&1
if %errorlevel%==0 (
    bash "%SCRIPT_DIR%aegisctl.sh" %*
    goto :eof
)

REM Fall back to WSL
where wsl >nul 2>&1
if %errorlevel%==0 (
    wsl bash "%SCRIPT_DIR%aegisctl.sh" %*
    goto :eof
)

echo [aegisctl] Neither bash nor wsl was found.
echo [aegisctl] Install Git for Windows or enable WSL, then retry.
exit /b 1
