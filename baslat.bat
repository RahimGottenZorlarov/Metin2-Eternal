@echo off
title METIN2 ETERNAL - Multiplayer Sunucu
color 0E
echo ========================================================
echo    METIN2 ETERNAL (Lost Ark Edition) - Multiplayer Server
echo ========================================================
echo.
echo Sunucu baslatiliyor... (Port: 8080)
echo Kapatmak icin bu pencereyi kapatabilirsiniz.
echo.
start "" "http://localhost:8080"
py "%~dp0server.py"
pause
