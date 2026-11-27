@echo off
setlocal
chcp 65001 >nul
set "COOKERY_PORT=4173"
where node.exe >nul 2>&1
if errorlevel 1 (
    echo Install Node.js 22 or later, then run this launcher again.
    pause
    exit /b 1
)

node.exe "%~dp0launch-game.mjs"
if errorlevel 1 (
    pause
    exit /b 1
)

start "" "http://127.0.0.1:%COOKERY_PORT%/"
if errorlevel 1 (
    echo Open http://127.0.0.1:%COOKERY_PORT%/ in your browser.
    pause
    exit /b 1
)
exit /b 0
