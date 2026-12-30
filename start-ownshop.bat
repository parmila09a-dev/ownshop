@echo off
title OwnShop - localhost
cd /d "%~dp0"
echo.
rem Old admin page (moved to the new /admin panel) - remove it if it is still here.
if exist "src\app\(app)\admin" rmdir /s /q "src\app\(app)\admin"
echo [1/4] Installing packages (first time takes a few minutes)...
call npm install
if errorlevel 1 goto fail
echo.
echo [2/4] Starting the local database...
call npx prisma dev --name ownshop --detach
echo.
echo [3/4] Updating the database tables...
call npx prisma migrate deploy
if errorlevel 1 goto fail
call npx prisma generate
if errorlevel 1 goto fail
echo.
echo [4/4] Starting OwnShop at http://localhost:3000  (keep this window open; close it to stop)
start "" cmd /c "timeout /t 10 >/dev/null & start http://localhost:3000"
call npm run dev
goto end
:fail
echo.
echo Something went wrong. Copy the red text above and send it to Claude.
pause
:end
