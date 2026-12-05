@echo off
cd /d "%~dp0backend"
if not exist ".venv\Scripts\python.exe" (
  echo Run start.bat first.
  pause & exit /b 1
)
".venv\Scripts\python.exe" check_key.py
pause
