@echo off
cd /d "%~dp0"
echo ============================================================
echo   PhytoVision Pro - Plant Leaf Disease Detection Server
echo   Zero-Config Launcher (http://127.0.0.1:8000)
echo ============================================================

if not exist ".venv\Scripts\python.exe" (
    echo [Setup] Creating Python virtual environment in .venv ...
    where py >nul 2>&1
    if %errorlevel%==0 (
        py -3 -m venv .venv
    ) else (
        python -m venv .venv
    )
    if not exist ".venv\Scripts\python.exe" (
        echo [Error] Python 3.10+ was not found on PATH. Please install Python 3 and retry.
        pause
        exit /b 1
    )
    echo [Setup] Installing dependencies from requirements.txt ...
    ".venv\Scripts\python.exe" -m pip install --upgrade pip
    ".venv\Scripts\python.exe" -m pip install -r requirements.txt
    if errorlevel 1 (
        echo [Error] Dependency installation failed.
        pause
        exit /b 1
    )
)

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://127.0.0.1:8000"
".venv\Scripts\python.exe" app.py
pause
