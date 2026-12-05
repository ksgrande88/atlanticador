@echo off
cd /d "%~dp0"
py -3 --version >nul 2>&1
if not errorlevel 1 (
  py -3 iniciar_atlanticador.py
) else (
  python iniciar_atlanticador.py
)
if errorlevel 1 pause
