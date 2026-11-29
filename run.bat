@echo off
rem ============================================================
rem  Tiangong Workbench - one-click launcher
rem  1st run : auto create .venv and install deps (Tsinghua mirror)
rem  later   : start server directly at http://127.0.0.1:8760
rem  NOTE    : keep this file ASCII-only (cmd has known line-split
rem            bugs with UTF-8 comments under chcp 65001)
rem ============================================================
chcp 65001 >nul
title Tiangong Workbench
cd /d "%~dp0"

set "PYCMD="
where python >nul 2>nul && set "PYCMD=python"
if not defined PYCMD where py >nul 2>nul && set "PYCMD=py"
if not defined PYCMD (
    echo [ERROR] Python 3.10+ not found. Please install it and check "Add python.exe to PATH".
    echo         Download: https://www.python.org/downloads/windows/
    pause
    exit /b 1
)

if exist ".venv\Scripts\python.exe" goto :run

echo [INIT] First run: creating virtual environment .venv ...
%PYCMD% -m venv .venv
if not exist ".venv\Scripts\python.exe" (
    echo [ERROR] Failed to create virtual environment. Check your Python installation.
    pause
    exit /b 1
)
echo [INIT] Upgrading pip via Tsinghua mirror ...
".venv\Scripts\python.exe" -m pip install --upgrade pip -i https://pypi.tuna.tsinghua.edu.cn/simple --quiet
echo [INIT] Installing dependencies, please wait ...
".venv\Scripts\python.exe" -m pip install -r requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple
if errorlevel 1 (
    echo [ERROR] Failed to install dependencies. Check your network and run run.bat again.
    pause
    exit /b 1
)

:run
echo.
".venv\Scripts\python.exe" -m app.main
if errorlevel 1 pause@echo off
rem ============================================================
rem  Tiangong Workbench - one-click launcher
rem  1st run : auto create .venv and install deps (Tsinghua mirror)
rem  later   : start server directly at http://127.0.0.1:8760
rem  NOTE    : keep this file ASCII-only (cmd has known line-split
rem            bugs with UTF-8 comments under chcp 65001)
rem ============================================================
chcp 65001 >nul
title Tiangong Workbench
cd /d "%~dp0"

set "PYCMD="
where python >nul 2>nul && set "PYCMD=python"
if not defined PYCMD where py >nul 2>nul && set "PYCMD=py"
if not defined PYCMD (
    echo [ERROR] Python 3.10+ not found. Please install it and check "Add python.exe to PATH".
    echo         Download: https://www.python.org/downloads/windows/
    pause
    exit /b 1
)

if exist ".venv\Scripts\python.exe" goto :run

echo [INIT] First run: creating virtual environment .venv ...
%PYCMD% -m venv .venv
if not exist ".venv\Scripts\python.exe" (
    echo [ERROR] Failed to create virtual environment. Check your Python installation.
    pause
    exit /b 1
)
echo [INIT] Upgrading pip via Tsinghua mirror ...
".venv\Scripts\python.exe" -m pip install --upgrade pip -i https://pypi.tuna.tsinghua.edu.cn/simple --quiet
echo [INIT] Installing dependencies, please wait ...
".venv\Scripts\python.exe" -m pip install -r requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple
if errorlevel 1 (
    echo [ERROR] Failed to install dependencies. Check your network and run run.bat again.
    pause
    exit /b 1
)

if not exist "app\static\js\vendor\marked.min.js" (
    echo [INIT] Downloading markdown library for Notes module ...
    mkdir "app\static\js\vendor" 2>nul
    curl -sL -o "app\static\js\vendor\marked.min.js" "https://cdn.jsdelivr.net/npm/marked/marked.min.js" 2>nul
    if not exist "app\static\js\vendor\marked.min.js" (
        powershell -NoProfile -Command "try { Invoke-WebRequest -Uri 'https://cdn.jsdelivr.net/npm/marked/marked.min.js' -OutFile 'app\static\js\vendor\marked.min.js' -UseBasicParsing } catch {}" 2>nul
    )
    if exist "app\static\js\vendor\marked.min.js" (
        echo [INIT] Markdown library ready.
    ) else (
        echo [WARN] Download failed. Notes preview needs marked.min.js .
        echo        Manual download: https://cdn.jsdelivr.net/npm/marked/marked.min.js
        echo        Save it as:  app\static\js\vendor\marked.min.js
    )
)

:run
echo.
".venv\Scripts\python.exe" -m app.main
if errorlevel 1 pause