@echo off
cd /d "%~dp0"
title Food Center Ordering - Public Web Demo (Localtunnel)
echo ==============================================================
echo   South Indian Menu - Public Web Demo (Localtunnel)
echo   Kinathukadavu, Coimbatore
echo ==============================================================
echo.
echo 1. Starting local Node.js server...
start "Food Center Server" cmd /c "node server.js"
timeout /t 2 /nobreak >nul
echo.
echo 2. Opening public tunnel...
npx localtunnel --port 3000
pause
