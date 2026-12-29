@echo off
setlocal
title Notare - SERVIDOR DA EQUIPE
cd /d "%~dp0"
node live/start.cjs --equipe
if errorlevel 1 pause
