@echo off
title Nex-Frame
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js nao encontrado.
  echo  Instale em https://nodejs.org e rode este arquivo de novo.
  echo.
  pause
  exit /b 1
)
node server.mjs
if errorlevel 1 pause
