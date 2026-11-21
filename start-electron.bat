@echo off
setlocal
cd /d "%~dp0" || goto :error

rem Codex may set this for its own tools; Electron needs it unset to open a window.
set "ELECTRON_RUN_AS_NODE="

where npm >nul 2>&1 || (
  echo Node.js and npm are required. Install them, then try again.
  goto :error
)

call npm run electron:dev
if errorlevel 1 goto :error
exit /b 0

:error
echo.
echo Could not start the Electron app.
pause
exit /b 1
