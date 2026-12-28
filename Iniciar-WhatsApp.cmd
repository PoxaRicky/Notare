@echo off
cd /d "%~dp0"
if not exist "node_modules\@whiskeysockets\baileys\package.json" (
  echo Instalando dependencias do Notare...
  call npm.cmd ci --ignore-scripts --no-fund
  if errorlevel 1 (
    echo Confira a instalacao do Node.js 22.12 ou superior e a internet.
    pause
    exit /b 1
  )
)
node whatsapp\qr-server.cjs
pause
