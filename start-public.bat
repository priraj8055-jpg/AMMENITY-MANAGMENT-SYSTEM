@echo off
cd /d "%~dp0"
title Food Center Ordering - Public Web Demo
echo ==============================================================
echo   South Indian Menu - Public Web Demo Launcher
echo   Kinathukadavu, Coimbatore
echo ==============================================================
echo.
echo Starting local application server and open-source public tunnel...
echo (Anyone on any laptop, phone, or Wi-Fi can access your live demo!)
echo.
node launch-public.js
pause
