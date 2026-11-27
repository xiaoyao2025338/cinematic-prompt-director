@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo   Cinematic Prompt Director - Local Server
echo   ----------------------------------------
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo   [ERROR] Node.js not found. Install Node.js first.
  pause
  exit /b 1
)
echo   Starting server, browser will open in 2 seconds...
start "" /b powershell -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:8765'" >nul 2>&1
node proxy.js
pause
