@echo off
TITLE TM Clipper - Studio Launcher
echo ========================================================
echo               TM CLIPPER - VIDEO STUDIO
echo ========================================================
echo.

if not exist "storage\sessions" mkdir storage\sessions
if not exist "storage\credentials" mkdir storage\credentials

echo [1/2] Starting FastAPI Backend on http://127.0.0.1:8000 ...
start "TM Clipper - Backend" cmd /k "python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000"

echo [2/2] Starting Next.js Frontend on http://localhost:3000 ...
start "TM Clipper - Frontend" cmd /k "cd frontend && npm run dev"

timeout /t 4 >nul
start http://localhost:3000
echo.
echo TM Clipper is running at http://localhost:3000
echo API Docs at http://127.0.0.1:8000/docs
pause
