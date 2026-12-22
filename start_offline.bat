@echo off
setlocal
cd /d "%~dp0"

where powershell.exe >nul 2>&1
if not errorlevel 1 (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0offline_server.ps1"
  if not errorlevel 1 exit /b 0
)

echo.
echo Windows PowerShell is unavailable.
echo.
echo This computer needs the built-in Windows PowerShell launcher.
echo Alternatively, install Python 3 and use offline_server.py.
echo.
pause
exit /b 1
