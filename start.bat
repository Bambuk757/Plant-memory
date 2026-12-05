@echo off
setlocal
cd /d "%~dp0"
if not exist "backend\requirements.txt" (
  echo Put start.bat into the Plant-memory-main folder, next to backend and frontend.
  pause & exit /b 1
)
rem Old Windows variables must not override the keys from backend\.env
set "GEMINI_API_KEY="
set "GOOGLE_API_KEY="

if not exist "backend\.env" (
  copy "backend\.env.example" "backend\.env" >nul
  echo Write your API key in Notepad, save and close it.
  notepad "backend\.env"
)
if not exist "frontend\.env" copy "frontend\.env.example" "frontend\.env" >nul

if not exist "backend\.venv\Scripts\python.exe" (
  py -m venv "backend\.venv" || goto :fail
)
"backend\.venv\Scripts\python.exe" -c "import fastapi, uvicorn, sqlalchemy, cv2, google.genai, multipart, dotenv" 2>nul
if errorlevel 1 (
  "backend\.venv\Scripts\python.exe" -m pip install -r "backend\requirements.txt" || goto :fail
)

if not exist "frontend\node_modules\.bin\vite.cmd" (
  pushd frontend
  call npm install
  if errorlevel 1 call npm install --registry=https://registry.npmmirror.com
  popd
)
if not exist "frontend\node_modules\.bin\vite.cmd" goto :fail

start "Plant Memory - backend" /d "%~dp0backend" cmd /k ".venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"
start "Plant Memory - frontend" /d "%~dp0frontend" cmd /k "npm run dev"
echo.
echo ===== OPEN ON THE PHONE (same Wi-Fi as this PC) =====
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do for /f "tokens=* delims= " %%b in ("%%a") do echo    http://%%b:5173/scan
echo ====================================================
echo.
timeout /t 8 /nobreak >nul
start "" http://localhost:5173/scan
exit /b 0

:fail
echo.
echo Something went wrong. Send a screenshot of this window.
pause
exit /b 1
