@echo off
rem Starts CourtIQ for a demo: the backend and the Expo app server, each in its own window.
rem Needs PostgreSQL running and the DB_PASSWORD environment variable set (see RUNNING.md).
cd /d "%~dp0"

rem An Expo window left open from before keeps port 8081 busy, so the new one can't start.
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":8081 " ^| findstr LISTENING') do (
  echo Closing the old Expo server on port 8081 ^(process %%p^)...
  taskkill /PID %%p /F >nul 2>&1
)
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":8082 " ^| findstr LISTENING') do (
  echo Closing the old backend on port 8082 ^(process %%p^)...
  taskkill /PID %%p /F >nul 2>&1
)

start "CourtIQ backend" cmd /k "cd /d %~dp0backend && mvnw.cmd spring-boot:run"
start "CourtIQ app" cmd /k "cd /d %~dp0frontend && npx expo start -c"
echo.
echo Two windows are opening. When the app window shows a QR code:
echo   - iPhone: open the Camera, scan the QR code, open in Expo Go.
echo   - Android emulator: start it from Android Studio, then press  a  in the app window.
