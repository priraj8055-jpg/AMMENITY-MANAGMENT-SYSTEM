@echo off
cd /d "%~dp0"
echo =======================================================
echo   Running Automated Test Suite...
echo =======================================================
node --test test/app.test.js
pause
