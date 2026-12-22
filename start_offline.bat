@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  python offline_server.py
) else (
  py -3 offline_server.py
)
if errorlevel 1 (
  echo.
  echo Could not start the offline game. Check that Python 3 is installed.
  pause
)
