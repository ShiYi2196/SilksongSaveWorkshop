@echo off
setlocal
cd /d "%~dp0"
set "mode="
if /i "%~1"=="--no-browser" set "mode=--no-browser"
where py.exe >nul 2>nul
if errorlevel 1 (
    python -B launcher.py %mode%
) else (
    py -3 -B launcher.py %mode%
)
if errorlevel 1 (
    echo Automatic search needs Python 3.9 or later. Opening manual mode instead.
    start "" "%~dp0index.html"
    pause
)
