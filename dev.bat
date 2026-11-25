@echo off
cd /d "%~dp0"
if exist "config.bat" call "config.bat"
set NO_BROWSER=1
start "Backend Rekap Kas" cmd /k "cd /d %~dp0 && go run ."
start "Frontend Rekap Kas" cmd /k "cd /d %~dp0frontend && npm run dev"
timeout /t 3 >nul
start "" http://localhost:5173
