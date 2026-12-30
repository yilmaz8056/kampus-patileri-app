@echo off
title Kampus Patileri 3D Sunucusu
cd /d "%~dp0"
echo Kampus Patileri 3D baslatiliyor: http://127.0.0.1:4173
start "" http://127.0.0.1:4173
node serve.js
pause
