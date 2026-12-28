@echo off
cd /d "%~dp0"
title Photobooth
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js n est pas installe. Telecharge la version LTS sur https://nodejs.org puis relance.
  pause
  exit /b 1
)
start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:8080/admin"
node server.js
pause
