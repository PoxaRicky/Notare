@echo off
cd /d "%~dp0"
if not exist node_modules\@whiskeysockets\baileys (
  call npm ci --ignore-scripts
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
node live/start.cjs
if errorlevel 1 pause
