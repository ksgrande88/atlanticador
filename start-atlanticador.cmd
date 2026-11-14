@echo off
cd /d "%~dp0"
py -3 serve.py --scenario
if errorlevel 1 pause
