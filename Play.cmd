@echo off
cd /d "%~dp0"
if not exist node_modules\three\build\three.module.js call npm install --no-audit --no-fund
if errorlevel 1 goto failed
set PORT=0
node serve.mjs --open
:failed
pause
