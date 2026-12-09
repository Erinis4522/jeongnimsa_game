@echo off
chcp 65001 >nul
title Jeongnimsa Game
cd /d "%~dp0"
where py >nul 2>nul && (py server\server.py) || (python server\server.py)
pause
