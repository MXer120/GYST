@echo off
cd /d "%~dp0"

echo === GYST Manual Update ===
echo.

echo [1/4] Building...
call npx electron-vite build
if errorlevel 1 (
    echo BUILD FAILED
    pause
    exit /b 1
)

echo [2/4] Copying to packaged app...
if exist "release\win-unpacked\resources\app\out" rmdir /s /q "release\win-unpacked\resources\app\out"
xcopy /s /e /i /q "out" "release\win-unpacked\resources\app\out"
copy /y "package.json" "release\win-unpacked\resources\app\package.json" >nul
if not exist "release\win-unpacked\resources\app\resources" mkdir "release\win-unpacked\resources\app\resources"
copy /y "resources\icon.ico" "release\win-unpacked\resources\app\resources\icon.ico" >nul

echo [3/4] Stamping icon...
call npx rcedit "release\win-unpacked\GetYourShitTogether.exe" --set-icon "resources\icon.ico" 2>nul

echo [4/4] Updating shortcuts...
powershell -ExecutionPolicy Bypass -File "%~dp0create-shortcut.ps1"

echo.
echo === Update complete! ===
echo Launching app...
start "" "%~dp0release\win-unpacked\GetYourShitTogether.exe"
