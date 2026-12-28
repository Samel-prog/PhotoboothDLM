@echo off
set "F=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\photobooth.cmd"
>"%F%" echo @start "Photobooth" /d "%~dp0." cmd /c Demarrer.bat
if errorlevel 1 (echo Echec.) else (echo Photobooth demarrera a l ouverture de la session Windows.)
pause
