@echo off
setlocal
title Notare - PILOTO - crie a senha de teste do admin
cd /d "%~dp0"
node live/start.cjs --piloto
if errorlevel 1 pause
