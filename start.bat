@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not defined SIGNWALL_LOCAL_DEMO set "SIGNWALL_LOCAL_DEMO=1"
if not defined SIGNWALL_PORT set "SIGNWALL_PORT=8765"

where python >nul 2>&1
if errorlevel 1 (
  echo Python 3.10+ is required.
  pause
  exit /b 1
)

python -c "import flask, PIL" >nul 2>&1
if errorlevel 1 (
  python -m pip install -r requirements.txt
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

echo Starting 42062-sign-wall on http://127.0.0.1:%SIGNWALL_PORT% ...
start "" /b cmd /c "timeout /t 1 /nobreak >nul && start http://127.0.0.1:%SIGNWALL_PORT%"
python app.py
if errorlevel 1 pause
