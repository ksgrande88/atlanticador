@echo off
cd /d "%~dp0"
py -3.12 serve.py
if errorlevel 1 pause
